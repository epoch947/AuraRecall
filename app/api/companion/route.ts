import { NextResponse } from 'next/server'
import { companionRequestSchema } from '@/features/sanctuary/contracts'
import { askCompanion, createMockCompanionAnswer } from '@/server/ai/companionService'
import { userOrResponse } from '@/server/auth/route'
import {
  consumeFeature,
  mockDelay,
  quotaErrorResponse,
  refundFeature,
} from '@/server/billing/entitlements'

export async function POST(request: Request) {
  const user = await userOrResponse()
  if (user instanceof Response) return user

  const parsed = companionRequestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid question' }, { status: 400 })

  const usage = await consumeFeature(user, 'askArchive')
  if (!usage.ok) return quotaErrorResponse(usage)

  if (process.env.USE_MOCK_API === 'true') {
    await mockDelay(1200)
    return NextResponse.json(createMockCompanionAnswer(parsed.data))
  }

  try {
    return NextResponse.json(await askCompanion(parsed.data))
  } catch (error) {
    console.error('[companion] failed:', error)
    await refundFeature(user, 'askArchive', usage)
    return NextResponse.json({ error: 'Aura could not answer right now.' }, { status: 503 })
  }
}
