import 'server-only'

import { PRICING, type BillingInterval } from '@/features/billing/plans'
import type { UserRecord } from '@/server/db/models'
import { withTransaction } from '@/server/db/pool'
import {
  claimBillingEvent,
  findSubscription,
  findUserIdByProviderCustomer,
  upsertSubscription,
} from '@/server/db/repositories/billingRepository'
import { resolveBillingMode } from '@/server/billing/entitlements'
import {
  createStripeCheckout,
  createStripePortal,
  STRIPE_PRODUCT,
  subscriptionFromStripe,
  type StripeSubscription,
} from '@/server/billing/stripe'

export type RedirectResult = { kind: 'redirect'; url: string } | { kind: 'unavailable' }

export async function startCheckout(
  user: UserRecord,
  interval: BillingInterval,
  origin: string,
): Promise<RedirectResult> {
  const mode = resolveBillingMode()
  if (mode === 'off') return { kind: 'unavailable' }

  const existing = await findSubscription(user.id)

  if (mode === 'mock') {
    const days = interval === 'year' ? 365 : 30
    await upsertSubscription({
      userId: user.id,
      plan: 'PLUS',
      status: 'active',
      provider: 'mock',
      providerCustomerId: `mock_${user.id}`,
      providerSubscriptionId: `mock_sub_${user.id}`,
      currentPeriodEnd: new Date(Date.now() + days * 86_400_000),
      cancelAtPeriodEnd: false,
    })
    return { kind: 'redirect', url: '/sanctuary?tab=keep&upgraded=1' }
  }

  const url = await createStripeCheckout({
    userId: user.id,
    email: user.email,
    customerId: existing?.provider === 'stripe' ? existing.providerCustomerId : null,
    interval,
    origin,
    trialDays: PRICING.trialDays,
  })
  return { kind: 'redirect', url }
}

export async function openBillingPortal(user: UserRecord, origin: string): Promise<RedirectResult> {
  const subscription = await findSubscription(user.id)
  if (!subscription || subscription.provider === 'none') return { kind: 'unavailable' }

  if (subscription.provider === 'mock') {
    // The mock portal simply cancels, so the downgrade path can be exercised locally.
    await upsertSubscription({
      ...subscription,
      plan: 'FREE',
      status: 'canceled',
      currentPeriodEnd: null,
      cancelAtPeriodEnd: false,
    })
    return { kind: 'redirect', url: '/sanctuary?tab=keep' }
  }

  if (!subscription.providerCustomerId) return { kind: 'unavailable' }
  return {
    kind: 'redirect',
    url: await createStripePortal(subscription.providerCustomerId, origin),
  }
}

export interface StripeEvent {
  id: string
  type: string
  data: { object: Record<string, unknown> }
}

/** Applies a verified Stripe event once. Returns false when the event was already handled. */
export async function handleStripeEvent(event: StripeEvent): Promise<boolean> {
  return withTransaction(async (transaction) => {
    if (!(await claimBillingEvent(event.id, event.type, transaction))) return false
    const object = event.data.object
    // One Stripe account serves AuraRecall and Aurum. Objects tagged for another
    // product are not ours; untagged ones predate tagging and are AuraRecall's.
    const product = (object.metadata as Record<string, string> | undefined)?.product
    if (product && product !== STRIPE_PRODUCT) return true

    if (event.type === 'checkout.session.completed') {
      const userId = (object.client_reference_id as string | null) ?? null
      const customer = (object.customer as string | null) ?? null
      if (userId && customer) {
        const current = await findSubscription(userId, transaction)
        await upsertSubscription(
          {
            userId,
            plan: 'PLUS',
            status: current?.status === 'trialing' ? 'trialing' : 'active',
            provider: 'stripe',
            providerCustomerId: customer,
            providerSubscriptionId: (object.subscription as string | null) ?? null,
            currentPeriodEnd: current?.currentPeriodEnd ? new Date(current.currentPeriodEnd) : null,
            cancelAtPeriodEnd: current?.cancelAtPeriodEnd ?? false,
          },
          transaction,
        )
      }
      return true
    }

    if (event.type.startsWith('customer.subscription.')) {
      const subscription = object as unknown as StripeSubscription
      const userId =
        subscription.metadata?.user_id ??
        (await findUserIdByProviderCustomer('stripe', subscription.customer, transaction))
      if (!userId) return true

      const row = subscriptionFromStripe(subscription, userId)
      if (event.type === 'customer.subscription.deleted') {
        row.plan = 'FREE'
        row.status = 'canceled'
      }
      await upsertSubscription(row, transaction)
    }
    return true
  })
}
