import { handleStripeEvent, type StripeEvent } from '@/server/billing/service'
import { verifyStripeSignature } from '@/server/billing/stripe'

export async function POST(request: Request) {
  const payload = await request.text()
  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? ''
  if (!verifyStripeSignature(payload, request.headers.get('stripe-signature'), secret)) {
    return Response.json({ error: 'Invalid signature' }, { status: 400 })
  }

  try {
    await handleStripeEvent(JSON.parse(payload) as StripeEvent)
    return new Response(null, { status: 204 })
  } catch (error) {
    console.error('[stripe-webhook] processing failed:', error)
    return Response.json({ error: 'Webhook processing failed' }, { status: 500 })
  }
}
