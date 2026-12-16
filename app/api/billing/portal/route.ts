import { NextResponse } from 'next/server'
import { openBillingPortal } from '@/server/billing/service'
import { requestOrigin, userOrResponse } from '@/server/auth/route'

export async function POST(request: Request) {
  const user = await userOrResponse()
  if (user instanceof Response) return user

  try {
    const result = await openBillingPortal(user, requestOrigin(request))
    if (result.kind === 'unavailable') {
      return NextResponse.json({ error: 'No subscription to manage' }, { status: 404 })
    }
    return NextResponse.json({ url: result.url })
  } catch (error) {
    console.error('[billing] portal failed:', error)
    return NextResponse.json({ error: 'Billing portal failed' }, { status: 502 })
  }
}
