import crypto from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { encodeStripeForm, subscriptionFromStripe, verifyStripeSignature } from './stripe'

const secret = 'whsec_test'
const payload = JSON.stringify({ id: 'evt_1', type: 'customer.subscription.updated' })

function sign(body: string, timestamp: number, key = secret) {
  const v1 = crypto.createHmac('sha256', key).update(`${timestamp}.${body}`).digest('hex')
  return `t=${timestamp},v1=${v1}`
}

describe('stripe webhook signatures', () => {
  const now = 1_800_000_000

  it('accepts a fresh, correctly signed payload', () => {
    expect(verifyStripeSignature(payload, sign(payload, now), secret, now)).toBe(true)
  })

  it('accepts when any of several v1 signatures matches (secret rotation)', () => {
    const header = `t=${now},v1=${'0'.repeat(64)},${sign(payload, now).split(',')[1]}`
    expect(verifyStripeSignature(payload, header, secret, now)).toBe(true)
  })

  it('rejects tampered bodies, wrong secrets, stale timestamps, and missing headers', () => {
    expect(verifyStripeSignature(payload + ' ', sign(payload, now), secret, now)).toBe(false)
    expect(verifyStripeSignature(payload, sign(payload, now, 'other'), secret, now)).toBe(false)
    expect(verifyStripeSignature(payload, sign(payload, now - 600), secret, now)).toBe(false)
    expect(verifyStripeSignature(payload, null, secret, now)).toBe(false)
    expect(verifyStripeSignature(payload, 't=abc,v1=zz', secret, now)).toBe(false)
  })
})

describe('stripe mapping', () => {
  it('encodes nested params in Stripe form style', () => {
    const encoded = encodeStripeForm({
      mode: 'subscription',
      line_items: [{ price: 'price_1', quantity: 1 }],
      subscription_data: { metadata: { user_id: 'u1' }, trial_period_days: undefined },
    })
    expect(encoded).toEqual([
      'mode=subscription',
      'line_items%5B0%5D%5Bprice%5D=price_1',
      'line_items%5B0%5D%5Bquantity%5D=1',
      'subscription_data%5Bmetadata%5D%5Buser_id%5D=u1',
    ])
  })

  it('maps subscription states to plans, reading the period end from items on new API versions', () => {
    const base = { id: 'sub_1', customer: 'cus_1', metadata: { user_id: 'u1' } }
    const trialing = subscriptionFromStripe(
      { ...base, status: 'trialing', items: { data: [{ current_period_end: 1_800_000_000 }] } },
      'u1',
    )
    expect(trialing).toMatchObject({
      plan: 'PLUS',
      status: 'trialing',
      providerCustomerId: 'cus_1',
    })
    expect(trialing.currentPeriodEnd?.toISOString()).toBe('2027-01-15T08:00:00.000Z')
    expect(subscriptionFromStripe({ ...base, status: 'canceled' }, 'u1').plan).toBe('FREE')
    expect(subscriptionFromStripe({ ...base, status: 'incomplete' }, 'u1')).toMatchObject({
      plan: 'FREE',
      status: 'inactive',
    })
  })
})
