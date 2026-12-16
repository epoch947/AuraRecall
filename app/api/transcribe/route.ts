import { NextResponse } from 'next/server'
import { MAX_AUDIO_BYTES } from '@/features/sanctuary/contracts'
import { MOCK_TRANSCRIPT, transcribeAudio } from '@/server/ai/transcribeService'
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

  if (Number(request.headers.get('content-length') ?? 0) > MAX_AUDIO_BYTES + 64_000) {
    return NextResponse.json({ error: 'Recording is too long' }, { status: 413 })
  }
  const form = await request.formData().catch(() => null)
  const audio = form?.get('audio')
  if (!(audio instanceof File) || audio.size === 0) {
    return NextResponse.json({ error: 'Missing recording' }, { status: 400 })
  }
  if (!audio.type.startsWith('audio/')) {
    return NextResponse.json({ error: 'Unsupported recording type' }, { status: 415 })
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return NextResponse.json({ error: 'Recording is too long' }, { status: 413 })
  }

  const usage = await consumeFeature(user, 'voice')
  if (!usage.ok) return quotaErrorResponse(usage)

  if (process.env.USE_MOCK_API === 'true') {
    await mockDelay(1500)
    return NextResponse.json({ text: MOCK_TRANSCRIPT })
  }

  try {
    return NextResponse.json({ text: await transcribeAudio(audio) })
  } catch (error) {
    console.error('[transcribe] failed:', error)
    await refundFeature(user, 'voice', usage)
    return NextResponse.json({ error: 'Transcription failed' }, { status: 503 })
  }
}
