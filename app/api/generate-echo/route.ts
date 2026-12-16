import { after, NextResponse } from 'next/server'
import { generateEchoRequestSchema, type VisualMeter } from '@/features/journal/contracts'
import { createMockEcho, generateEcho, persistPublicEcho } from '@/server/ai/echoService'
import { userOrResponse } from '@/server/auth/route'
import {
  consumeFeature,
  mockDelay,
  quotaErrorResponse,
  refundFeature,
} from '@/server/billing/entitlements'

export async function POST(request: Request) {
  const appUser = await userOrResponse()
  if (appUser instanceof Response) return appUser

  const parsed = generateEchoRequestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid journal entry' }, { status: 400 })
  }

  const reflection = await consumeFeature(appUser, 'reflection')
  if (!reflection.ok) return quotaErrorResponse(reflection)

  // Visual echoes are metered separately; when exhausted the ritual continues text-only.
  const visualUse = await consumeFeature(appUser, 'visualEcho')
  const visual: VisualMeter = visualUse.ok
    ? {
        included: true,
        remaining: visualUse.limit === null ? null : visualUse.limit - visualUse.used,
        resetsAt: visualUse.resetsAt,
      }
    : { included: false, remaining: 0, resetsAt: visualUse.error.error.resetsAt }

  if (process.env.USE_MOCK_API === 'true') {
    await mockDelay(4000)
    return NextResponse.json({ ...createMockEcho(visual.included), visual })
  }

  try {
    const { result, generated } = await generateEcho(parsed.data, { withImage: visual.included })

    if (parsed.data.isPublic) {
      after(async () => {
        try {
          await persistPublicEcho(parsed.data, generated, appUser.id)
        } catch (error) {
          console.error('[generate-echo] pool write failed:', error)
        }
      })
    }

    return NextResponse.json({ ...result, visual })
  } catch (error) {
    console.error('[generate-echo] AI generation failed:', error)
    await refundFeature(appUser, 'reflection', reflection)
    if (visualUse.ok) await refundFeature(appUser, 'visualEcho', visualUse)
    return NextResponse.json(
      {
        error: {
          code: 'AI_GENERATION_UNAVAILABLE',
          message: 'We could not create your visual echo right now. Please try again.',
        },
      },
      { status: 503 },
    )
  }
}
