import 'server-only'

import crypto from 'node:crypto'
import type { BillingInterval } from '@/features/billing/plans'
import type {
  SubscriptionStatus,
  SubscriptionUpsert,
} from '@/server/db/repositories/billingRepository'

const STRIPE_API = 'https://api.stripe.com/v1'
/** Tags AuraRecall's Stripe objects. Aurum shares the Stripe account and tags its own as 'aurum'. */
export const STRIPE_PRODUCT = 'aurarecall'

/** Flattens nested params into Stripe's form encoding: `a[b][0][c]=v`. */
export function encodeStripeForm(params: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(params).flatMap(([key, value]) => {
    if (value === undefined || value === null) return []
    const name = prefix ? `${prefix}[${key}]` : key
    if (Array.isArray(value)) {
      return value.flatMap((item, index) =>
        typeof item === 'object'
          ? encodeStripeForm(item as Record<string, unknown>, `${name}[${index}]`)
          : [`${encodeURIComponent(`${name}[${index}]`)}=${encodeURIComponent(String(item))}`],
      )
    }
    if (typeof value === 'object') return encodeStripeForm(value as Record<string, unknown>, name)
    return [`${encodeURIComponent(name)}=${encodeURIComponent(String(value))}`]
  })
}

async function stripePost<T>(path: string, params: Record<string, unknown>): Promise<T> {
  const response = await fetch(`${STRIPE_API}${path}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: encodeStripeForm(params).join('&'),
  })
  const payload = (await response.json()) as T & { error?: { message?: string } }
  if (!response.ok) {
    throw new Error(`Stripe ${path} failed: ${payload.error?.message ?? response.status}`)
  }
  return payload
}

export function stripePriceFor(interval: BillingInterval): string {
  const price =
    interval === 'year'
      ? process.env.STRIPE_PRICE_PLUS_YEARLY
      : process.env.STRIPE_PRICE_PLUS_MONTHLY
  if (!price) throw new Error(`Missing Stripe price for ${interval}ly Aura+`)
  return price
}

export async function createStripeCheckout(input: {
  userId: string
  email: string | null
  customerId: string | null
  interval: BillingInterval
  origin: string
  trialDays: number
}): Promise<string> {
  const session = await stripePost<{ url: string }>('/checkout/sessions', {
    mode: 'subscription',
    line_items: [{ price: stripePriceFor(input.interval), quantity: 1 }],
    success_url: `${input.origin}/sanctuary?tab=keep&upgraded=1`,
    cancel_url: `${input.origin}/pricing?canceled=1`,
    client_reference_id: input.userId,
    customer: input.customerId ?? undefined,
    customer_email: input.customerId ? undefined : (input.email ?? undefined),
    allow_promotion_codes: true,
    metadata: { product: STRIPE_PRODUCT, user_id: input.userId },
    subscription_data: {
      metadata: { product: STRIPE_PRODUCT, user_id: input.userId },
      trial_period_days: input.customerId ? undefined : input.trialDays,
    },
  })
  return session.url
}

export async function createStripePortal(customerId: string, origin: string): Promise<string> {
  const session = await stripePost<{ url: string }>('/billing_portal/sessions', {
    customer: customerId,
    return_url: `${origin}/sanctuary?tab=keep`,
  })
  return session.url
}

/** Verifies a `Stripe-Signature` header (`t=…,v1=…`) over the raw request body. */
export function verifyStripeSignature(
  payload: string,
  header: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
  toleranceSeconds = 300,
): boolean {
  if (!header || !secret) return false
  const parts = header.split(',').map((part) => part.split('=') as [string, string])
  const timestamp = Number(parts.find(([key]) => key === 't')?.[1])
  const signatures = parts.filter(([key]) => key === 'v1').map(([, value]) => value)
  if (!Number.isFinite(timestamp) || signatures.length === 0) return false
  if (Math.abs(nowSeconds - timestamp) > toleranceSeconds) return false

  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest()
  return signatures.some((signature) => {
    const candidate = Buffer.from(signature, 'hex')
    return candidate.length === expected.length && crypto.timingSafeEqual(candidate, expected)
  })
}

export interface StripeSubscription {
  id: string
  customer: string
  status: string
  cancel_at_period_end?: boolean
  current_period_end?: number
  items?: { data?: { current_period_end?: number }[] }
  metadata?: Record<string, string>
}

const STATUS_MAP: Record<string, SubscriptionStatus> = {
  active: 'active',
  trialing: 'trialing',
  past_due: 'past_due',
  unpaid: 'past_due',
  canceled: 'canceled',
  incomplete_expired: 'canceled',
}

/** Maps a Stripe subscription object to our subscription row. */
export function subscriptionFromStripe(
  subscription: StripeSubscription,
  userId: string,
): SubscriptionUpsert {
  const status = STATUS_MAP[subscription.status] ?? 'inactive'
  const periodEnd =
    subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end ?? null
  return {
    userId,
    plan: status === 'active' || status === 'trialing' || status === 'past_due' ? 'PLUS' : 'FREE',
    status,
    provider: 'stripe',
    providerCustomerId: subscription.customer,
    providerSubscriptionId: subscription.id,
    currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : null,
    cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
  }
}
