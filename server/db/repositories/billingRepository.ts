import 'server-only'

import type { PlanId } from '@/features/billing/plans'
import { getPool } from '@/server/db/pool'
import { toIsoString, type DatabaseExecutor } from '@/server/db/models'

export type SubscriptionStatus = 'active' | 'trialing' | 'past_due' | 'canceled' | 'inactive'
export type BillingProvider = 'none' | 'stripe' | 'mock'

export interface SubscriptionRecord {
  userId: string
  plan: PlanId
  status: SubscriptionStatus
  provider: BillingProvider
  providerCustomerId: string | null
  providerSubscriptionId: string | null
  currentPeriodEnd: string | null
  cancelAtPeriodEnd: boolean
}

interface SubscriptionRow {
  user_id: string
  plan: PlanId
  status: SubscriptionStatus
  provider: BillingProvider
  provider_customer_id: string | null
  provider_subscription_id: string | null
  current_period_end: Date | null
  cancel_at_period_end: boolean
}

const subscriptionColumns = `
  user_id, plan, status, provider, provider_customer_id,
  provider_subscription_id, current_period_end, cancel_at_period_end
`

function mapSubscription(row: SubscriptionRow): SubscriptionRecord {
  return {
    userId: row.user_id,
    plan: row.plan,
    status: row.status,
    provider: row.provider,
    providerCustomerId: row.provider_customer_id,
    providerSubscriptionId: row.provider_subscription_id,
    currentPeriodEnd: row.current_period_end ? toIsoString(row.current_period_end) : null,
    cancelAtPeriodEnd: row.cancel_at_period_end,
  }
}

export async function findSubscription(
  userId: string,
  database: DatabaseExecutor = getPool(),
): Promise<SubscriptionRecord | null> {
  const result = await database.query<SubscriptionRow>(
    `SELECT ${subscriptionColumns} FROM subscriptions WHERE user_id = $1::uuid`,
    [userId],
  )
  return result.rows[0] ? mapSubscription(result.rows[0]) : null
}

export async function findUserIdByProviderCustomer(
  provider: BillingProvider,
  customerId: string,
  database: DatabaseExecutor = getPool(),
): Promise<string | null> {
  const result = await database.query<{ user_id: string }>(
    `SELECT user_id FROM subscriptions WHERE provider = $1 AND provider_customer_id = $2`,
    [provider, customerId],
  )
  return result.rows[0]?.user_id ?? null
}

export type SubscriptionUpsert = Omit<SubscriptionRecord, 'currentPeriodEnd'> & {
  currentPeriodEnd: Date | null
}

export async function upsertSubscription(
  input: SubscriptionUpsert,
  database: DatabaseExecutor = getPool(),
): Promise<SubscriptionRecord> {
  const result = await database.query<SubscriptionRow>(
    `
      INSERT INTO subscriptions (
        user_id, plan, status, provider, provider_customer_id,
        provider_subscription_id, current_period_end, cancel_at_period_end
      )
      VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8)
      ON CONFLICT (user_id) DO UPDATE
      SET
        plan = EXCLUDED.plan,
        status = EXCLUDED.status,
        provider = EXCLUDED.provider,
        provider_customer_id = COALESCE(EXCLUDED.provider_customer_id, subscriptions.provider_customer_id),
        provider_subscription_id = COALESCE(
          EXCLUDED.provider_subscription_id,
          subscriptions.provider_subscription_id
        ),
        current_period_end = EXCLUDED.current_period_end,
        cancel_at_period_end = EXCLUDED.cancel_at_period_end,
        updated_at = now()
      RETURNING ${subscriptionColumns}
    `,
    [
      input.userId,
      input.plan,
      input.status,
      input.provider,
      input.providerCustomerId,
      input.providerSubscriptionId,
      input.currentPeriodEnd,
      input.cancelAtPeriodEnd,
    ],
  )
  return mapSubscription(result.rows[0])
}

/**
 * Atomically increments a usage counter unless it already reached `limit`.
 * Returns the new count, or null when the quota is exhausted.
 */
export async function consumeUsage(
  userId: string,
  feature: string,
  periodKey: string,
  limit: number,
  database: DatabaseExecutor = getPool(),
): Promise<number | null> {
  if (limit < 1) return null
  const result = await database.query<{ used: number }>(
    `
      INSERT INTO usage_counters (user_id, feature, period_key, used)
      VALUES ($1::uuid, $2, $3, 1)
      ON CONFLICT (user_id, feature, period_key) DO UPDATE
      SET used = usage_counters.used + 1, updated_at = now()
      WHERE usage_counters.used < $4
      RETURNING used
    `,
    [userId, feature, periodKey, limit],
  )
  return result.rows[0]?.used ?? null
}

export async function refundUsage(
  userId: string,
  feature: string,
  periodKey: string,
  database: DatabaseExecutor = getPool(),
): Promise<void> {
  await database.query(
    `
      UPDATE usage_counters
      SET used = GREATEST(used - 1, 0), updated_at = now()
      WHERE user_id = $1::uuid AND feature = $2 AND period_key = $3
    `,
    [userId, feature, periodKey],
  )
}

export async function listUsage(
  userId: string,
  buckets: { feature: string; periodKey: string }[],
  database: DatabaseExecutor = getPool(),
): Promise<Map<string, number>> {
  const result = await database.query<{ feature: string; period_key: string; used: number }>(
    `
      SELECT feature, period_key, used
      FROM usage_counters
      WHERE user_id = $1::uuid
        AND (feature, period_key) IN (
          SELECT * FROM unnest($2::text[], $3::text[])
        )
    `,
    [userId, buckets.map((b) => b.feature), buckets.map((b) => b.periodKey)],
  )
  return new Map(result.rows.map((row) => [`${row.feature}:${row.period_key}`, row.used]))
}

export async function claimBillingEvent(
  eventId: string,
  eventType: string,
  database: DatabaseExecutor = getPool(),
): Promise<boolean> {
  const result = await database.query(
    `
      INSERT INTO billing_events (event_id, event_type)
      VALUES ($1, $2)
      ON CONFLICT (event_id) DO NOTHING
      RETURNING event_id
    `,
    [eventId, eventType],
  )
  return result.rowCount === 1
}
