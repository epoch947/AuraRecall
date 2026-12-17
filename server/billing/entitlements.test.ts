import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createTestDatabase, testUser } from '@/test/pglite'
import { database, mockPoolModule } from '@/test/mockPool'

vi.mock('@/server/db/pool', () => mockPoolModule())

const {
  buildPlanSnapshot,
  consumeFeature,
  planFromSubscription,
  refundFeature,
  resolveBillingMode,
} = await import('./entitlements')
const { upsertSubscription } = await import('@/server/db/repositories/billingRepository')
const { handleStripeEvent, startCheckout, openBillingPortal } = await import('./service')

beforeAll(async () => {
  database.current = await createTestDatabase()
})
afterAll(() => database.current?.close())

const now = new Date('2026-12-16T12:00:00Z')

describe('billing mode', () => {
  it('prefers explicit mode, then Stripe keys, then mock outside production', () => {
    expect(resolveBillingMode({ BILLING_MODE: 'off', STRIPE_SECRET_KEY: 'sk' })).toBe('off')
    expect(resolveBillingMode({ STRIPE_SECRET_KEY: 'sk' })).toBe('stripe')
    expect(resolveBillingMode({ NODE_ENV: 'development' })).toBe('mock')
    expect(resolveBillingMode({ NODE_ENV: 'production' })).toBe('off')
  })
})

describe('plan resolution', () => {
  const sub = {
    userId: 'u',
    plan: 'PLUS' as const,
    status: 'active' as const,
    provider: 'stripe' as const,
    providerCustomerId: 'c',
    providerSubscriptionId: 's',
    currentPeriodEnd: '2026-12-20T00:00:00.000Z',
    cancelAtPeriodEnd: false,
  }

  it('grants Plus to active subscribers and admins only', () => {
    expect(planFromSubscription(null, { role: 'USER' }, now)).toBe('FREE')
    expect(planFromSubscription(null, { role: 'ADMIN' }, now)).toBe('PLUS')
    expect(planFromSubscription(sub, { role: 'USER' }, now)).toBe('PLUS')
    expect(planFromSubscription({ ...sub, status: 'canceled' }, { role: 'USER' }, now)).toBe('FREE')
  })

  it('keeps a three-day renewal grace and then lapses', () => {
    const ended = { ...sub, currentPeriodEnd: '2026-12-15T00:00:00.000Z' }
    expect(planFromSubscription(ended, { role: 'USER' }, now)).toBe('PLUS')
    const longAgo = { ...sub, currentPeriodEnd: '2026-12-01T00:00:00.000Z' }
    expect(planFromSubscription(longAgo, { role: 'USER' }, now)).toBe('FREE')
  })
})

describe('metered usage', () => {
  it('consumes atomically up to the free limit, refunds, then refuses', async () => {
    const user = testUser(await database.current!.createUser())
    const results = []
    for (let i = 0; i < 4; i++) results.push(await consumeFeature(user, 'visualEcho', now))

    expect(results.map((r) => r.ok)).toEqual([true, true, true, false])
    const refused = results[3]
    expect(refused.ok === false && refused.error.error.code).toBe('QUOTA_EXCEEDED')
    expect(refused.ok === false && refused.error.error.resetsAt).toBe('2026-12-21T00:00:00.000Z')

    const last = results[2]
    if (last.ok) await refundFeature(user, 'visualEcho', last)
    expect((await consumeFeature(user, 'visualEcho', now)).ok).toBe(true)
  })

  it('never oversells under concurrency', async () => {
    const user = testUser(await database.current!.createUser())
    const results = await Promise.all(
      Array.from({ length: 8 }, () => consumeFeature(user, 'askArchive', now)),
    )
    expect(results.filter((r) => r.ok)).toHaveLength(3)
  })

  it('reports locked features as PLUS_REQUIRED and opens them for subscribers', async () => {
    const id = await database.current!.createUser()
    const user = testUser(id)
    const locked = await consumeFeature(user, 'voice', now)
    expect(locked.ok === false && locked.error.error.code).toBe('PLUS_REQUIRED')

    await upsertSubscription({
      userId: id,
      plan: 'PLUS',
      status: 'active',
      provider: 'mock',
      providerCustomerId: null,
      providerSubscriptionId: null,
      currentPeriodEnd: new Date('2027-01-16T00:00:00Z'),
      cancelAtPeriodEnd: false,
    })
    expect((await consumeFeature(user, 'voice', now)).ok).toBe(true)

    const snapshot = await buildPlanSnapshot(user, now)
    expect(snapshot.plan).toBe('PLUS')
    expect(snapshot.usage.voice).toMatchObject({ used: 1, limit: 120, period: 'month' })
    expect(snapshot.usage.forecast?.limit).toBeNull()
  })
})

describe('checkout and webhooks', () => {
  it('upgrades instantly and downgrades through the portal in mock mode', async () => {
    vi.stubEnv('BILLING_MODE', 'mock')
    const user = testUser(await database.current!.createUser())
    expect(await startCheckout(user, 'year', 'http://x')).toMatchObject({ kind: 'redirect' })
    expect((await buildPlanSnapshot(user)).plan).toBe('PLUS')
    await openBillingPortal(user, 'http://x')
    expect((await buildPlanSnapshot(user)).plan).toBe('FREE')
    vi.unstubAllEnvs()
  })

  it('refuses checkout when billing is off', async () => {
    vi.stubEnv('BILLING_MODE', 'off')
    const user = testUser(await database.current!.createUser())
    expect(await startCheckout(user, 'month', 'http://x')).toEqual({ kind: 'unavailable' })
    vi.unstubAllEnvs()
  })

  it('applies Stripe subscription events once and handles cancellation', async () => {
    const id = await database.current!.createUser()
    const user = testUser(id)
    const subscription = {
      id: 'sub_9',
      customer: 'cus_9',
      status: 'active',
      current_period_end: Math.floor(Date.now() / 1000) + 86_400 * 30,
      metadata: { user_id: id },
    }
    const created = {
      id: 'evt_a',
      type: 'customer.subscription.created',
      data: { object: subscription },
    }
    expect(await handleStripeEvent(created)).toBe(true)
    expect(await handleStripeEvent(created)).toBe(false)
    expect((await buildPlanSnapshot(user)).plan).toBe('PLUS')

    // Later events may omit metadata; the customer id still resolves the user.
    await handleStripeEvent({
      id: 'evt_b',
      type: 'customer.subscription.deleted',
      data: { object: { ...subscription, metadata: {}, status: 'canceled' } },
    })
    const snapshot = await buildPlanSnapshot(user)
    expect(snapshot.plan).toBe('FREE')
    expect(snapshot.status).toBe('canceled')
  })

  it('ignores Aurum subscriptions on the shared Stripe account', async () => {
    const id = await database.current!.createUser()
    const aurum = { product: 'aurum', user_id: id }
    await handleStripeEvent({
      id: 'evt_aurum_1',
      type: 'customer.subscription.created',
      data: { object: { id: 'sub_au', customer: 'cus_au', status: 'active', metadata: aurum } },
    })
    // Aurum puts its own reference here; it must not be read as an AuraRecall user id.
    await handleStripeEvent({
      id: 'evt_aurum_2',
      type: 'checkout.session.completed',
      data: { object: { client_reference_id: id, customer: 'cus_au', metadata: aurum } },
    })
    expect((await buildPlanSnapshot(testUser(id))).plan).toBe('FREE')
  })
})
