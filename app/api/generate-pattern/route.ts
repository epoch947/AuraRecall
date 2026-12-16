import { NextResponse } from 'next/server'
import { generatePatternsRequestSchema } from '@/features/journal/contracts'
import { createMockPatterns, generatePatterns } from '@/server/ai/patternService'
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

  const parsed = generatePatternsRequestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid journal history' }, { status: 400 })
  }

  const usage = await consumeFeature(user, 'moonReport')
  if (!usage.ok) return quotaErrorResponse(usage)

  if (process.env.USE_MOCK_API === 'true') {
    await mockDelay(2000)
    return NextResponse.json(createMockPatterns())
  }

  try {
    return NextResponse.json(await generatePatterns(parsed.data.echoes))
  } catch (error) {
    console.error('[generate-pattern] OpenAI call failed:', error)
    await refundFeature(user, 'moonReport', usage)
    return NextResponse.json({ error: 'Pattern recognition failed' }, { status: 500 })
  }
}
