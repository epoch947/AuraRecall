import 'server-only'

import type { BillingMode, PlanSnapshot, QuotaError, Usage } from '@/features/billing/contracts'
import {
  FEATURES,
  periodKey,
  periodResetsAt,
  quotaFor,
  type Feature,
  type MeteredFeature,
  type PlanId,
} from '@/features/billing/plans'
import type { UserRecord } from '@/server/db/models'
import {
  consumeUsage,
  findSubscription,
  listUsage,
  refundUsage,
  type SubscriptionRecord,
} from '@/server/db/repositories/billingRepository'

export function resolveBillingMode(
  env: Record<string, string | undefined> = process.env,
): BillingMode {
  const explicit = env.BILLING_MODE
  if (explicit === 'stripe' || explicit === 'mock' || explicit === 'off') return explicit
  if (env.STRIPE_SECRET_KEY) return 'stripe'
  return env.NODE_ENV === 'production' ? 'off' : 'mock'
}

const PAID_STATUSES = new Set(['active', 'trialing', 'past_due'])

export function planFromSubscription(
  subscription: SubscriptionRecord | null,
  user: Pick<UserRecord, 'role'>,
  now = new Date(),
): PlanId {
  if (user.role === 'ADMIN') return 'PLUS'
  if (!subscription || subscription.plan !== 'PLUS') return 'FREE'
  if (!PAID_STATUSES.has(subscription.status)) return 'FREE'
  if (subscription.currentPeriodEnd && new Date(subscription.currentPeriodEnd) < now) {
    // Grace of three days for renewals that are still being collected.
    return now.getTime() - new Date(subscription.currentPeriodEnd).getTime() < 3 * 86_400_000
      ? 'PLUS'
      : 'FREE'
  }
  return 'PLUS'
}

export async function resolvePlan(user: UserRecord, now = new Date()) {
  const subscription = await findSubscription(user.id)
  return { plan: planFromSubscription(subscription, user, now), subscription }
}

export type ConsumeResult =
  | {
      ok: true
      plan: PlanId
      used: number
      limit: number | null
      resetsAt: string | null
      periodKey: string
    }
  | { ok: false; plan: PlanId; error: QuotaError }

export async function consumeFeature(
  user: UserRecord,
  feature: MeteredFeature,
  now = new Date(),
): Promise<ConsumeResult> {
  const { plan } = await resolvePlan(user, now)
  const quota = quotaFor(plan, feature)
  const key = periodKey(quota.period, now)
  const resetsAt = periodResetsAt(quota.period, now)?.toISOString() ?? null

  if (quota.limit === null) {
    return { ok: true, plan, used: 0, limit: null, resetsAt, periodKey: key }
  }

  const used = await consumeUsage(user.id, feature, key, quota.limit)
  if (used !== null) return { ok: true, plan, used, limit: quota.limit, resetsAt, periodKey: key }

  const locked = quota.limit === 0
  return {
    ok: false,
    plan,
    error: {
      error: {
        code: locked ? 'PLUS_REQUIRED' : 'QUOTA_EXCEEDED',
        feature,
        limit: quota.limit,
        resetsAt,
        message: locked
          ? 'This is part of Aura+.'
          : resetsAt
            ? 'You have used this for now. It refreshes soon, or continue with Aura+.'
            : 'You have used your free tries. Aura+ keeps it open.',
      },
    },
  }
}

export async function refundFeature(
  user: UserRecord,
  feature: MeteredFeature,
  consumed: Extract<ConsumeResult, { ok: true }>,
): Promise<void> {
  if (consumed.limit === null) return
  await refundUsage(user.id, feature, consumed.periodKey)
}

export function quotaErrorResponse(result: Extract<ConsumeResult, { ok: false }>): Response {
  return Response.json(result.error, { status: 402 })
}

export async function buildPlanSnapshot(user: UserRecord, now = new Date()): Promise<PlanSnapshot> {
  const { plan, subscription } = await resolvePlan(user, now)
  const buckets = FEATURES.map((feature) => ({
    feature,
    periodKey: periodKey(quotaFor(plan, feature).period, now),
  }))
  const usedMap = await listUsage(user.id, buckets)

  const usage = Object.fromEntries(
    buckets.map(({ feature, periodKey: key }): [Feature, Usage] => {
      const quota = quotaFor(plan, feature)
      return [
        feature,
        {
          used: usedMap.get(`${feature}:${key}`) ?? 0,
          limit: quota.limit,
          period: quota.period,
          resetsAt: periodResetsAt(quota.period, now)?.toISOString() ?? null,
        },
      ]
    }),
  ) as Record<Feature, Usage>

  return {
    plan,
    billingMode: resolveBillingMode(),
    status: user.role === 'ADMIN' ? 'admin' : (subscription?.status ?? 'inactive'),
    renewsAt: subscription?.currentPeriodEnd ?? null,
    cancelAtPeriodEnd: subscription?.cancelAtPeriodEnd ?? false,
    canManage: Boolean(
      subscription && subscription.provider !== 'none' && subscription.plan === 'PLUS',
    ),
    usage,
  }
}

export function plusRequiredResponse(feature: Feature): Response {
  const body: QuotaError = {
    error: {
      code: 'PLUS_REQUIRED',
      feature,
      limit: 0,
      resetsAt: null,
      message: 'This is part of Aura+.',
    },
  }
  return Response.json(body, { status: 402 })
}

export function mockDelay(defaultMs: number): Promise<void> {
  const ms = Number(process.env.MOCK_API_DELAY_MS ?? defaultMs)
  return new Promise((resolve) => setTimeout(resolve, ms))
}
