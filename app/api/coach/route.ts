import { NextResponse } from 'next/server'
import { coachRequestSchema } from '@/features/sanctuary/coach/contract'
import { userOrResponse } from '@/server/auth/route'
import { quotaErrorResponse } from '@/server/billing/entitlements'
import { CoachRequestError, CoachUnavailableError, runCoach } from '@/server/agent/coachService'

export async function POST(request: Request) {
  const user = await userOrResponse()
  if (user instanceof Response) return user

  const parsed = coachRequestSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid conversation' }, { status: 400 })

  try {
    const outcome = await runCoach(user, parsed.data)
    if (outcome.kind === 'quota') return quotaErrorResponse(outcome.result)
    return NextResponse.json(outcome.response)
  } catch (error) {
    if (error instanceof CoachRequestError)
      return NextResponse.json({ error: error.message }, { status: 400 })
    if (error instanceof CoachUnavailableError)
      return NextResponse.json({ error: error.message }, { status: 503 })
    throw error
  }
}
