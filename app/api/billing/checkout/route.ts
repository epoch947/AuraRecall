import { NextResponse } from 'next/server'
import { checkoutRequestSchema } from '@/features/billing/contracts'
import { startCheckout } from '@/server/billing/service'
import { requestOrigin, userOrResponse } from '@/server/auth/route'

export async function POST(request: Request) {
  const user = await userOrResponse()
  if (user instanceof Response) return user

  const parsed = checkoutRequestSchema.safeParse(await request.json().catch(() => ({})))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid interval' }, { status: 400 })

  try {
    const result = await startCheckout(user, parsed.data.interval, requestOrigin(request))
    if (result.kind === 'unavailable') {
      return NextResponse.json({ error: 'Checkout is not open yet' }, { status: 503 })
    }
    return NextResponse.json({ url: result.url })
  } catch (error) {
    console.error('[billing] checkout failed:', error)
    return NextResponse.json({ error: 'Checkout failed' }, { status: 502 })
  }
}
