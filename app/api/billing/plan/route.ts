import { NextResponse } from 'next/server'
import { buildPlanSnapshot } from '@/server/billing/entitlements'
import { userOrResponse } from '@/server/auth/route'

export async function GET() {
  const user = await userOrResponse()
  if (user instanceof Response) return user
  return NextResponse.json(await buildPlanSnapshot(user))
}
