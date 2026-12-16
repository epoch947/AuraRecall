import { NextResponse } from 'next/server'
import { limitOf } from '@/features/billing/plans'
import { userOrResponse } from '@/server/auth/route'
import { resolvePlan } from '@/server/billing/entitlements'
import { findKindredEchoes } from '@/server/db/repositories/publicEchoRepository'

export async function GET() {
  const user = await userOrResponse()
  if (user instanceof Response) return user

  try {
    const { plan } = await resolvePlan(user)
    const limit = limitOf(plan, 'kindred')
    const matches = await findKindredEchoes(user.id, limit)
    return NextResponse.json({
      plan,
      limit,
      hasBasis: matches !== null,
      // Author ids never leave the server; clients only get capabilities.
      echoes: (matches ?? []).map((echo) => ({
        id: echo.id,
        color: echo.color,
        insight: echo.insight,
        weather: echo.weather,
        resonances: echo.resonances,
        createdAt: echo.createdAt.toISOString(),
        similarity: Math.round(echo.similarity * 100) / 100,
        canWhisper: true,
        isOwn: false,
      })),
    })
  } catch (error) {
    console.error('[kindred] failed:', error)
    return NextResponse.json({ error: 'Kindred echoes are unavailable' }, { status: 500 })
  }
}
