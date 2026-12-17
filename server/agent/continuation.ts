import 'server-only'

import crypto from 'node:crypto'

/** How long the browser has to run a client tool and come back. */
export const CONTINUATION_TTL_MS = 10 * 60_000

export interface Continuation {
  userId: string
  pending: string[]
  round: number
  periodKey: string | null
  limited: boolean
}

function secret(): string {
  const value = process.env.COACH_SECRET || process.env.CLERK_SECRET_KEY
  if (value) return value
  if (process.env.NODE_ENV === 'production') throw new Error('COACH_SECRET is not configured')
  return 'aura-dev-only-coach-secret'
}

const b64 = (s: string) => Buffer.from(s).toString('base64url')
const sign = (payload: string) =>
  crypto.createHmac('sha256', secret()).update(payload).digest('base64url')

/**
 * A signed note that this user already paid for this question and is owed
 * exactly these client tool results. Without it, a client could send made-up
 * tool results as a "continuation" and get answers without using quota.
 */
export function signContinuation(c: Continuation, now = Date.now()): string {
  const payload = b64(
    JSON.stringify({
      u: c.userId,
      p: [...c.pending].sort(),
      r: c.round,
      k: c.periodKey,
      l: c.limited,
      e: now + CONTINUATION_TTL_MS,
    }),
  )
  return `${payload}.${sign(payload)}`
}

export function verifyContinuation(
  token: string,
  userId: string,
  pending: string[],
  now = Date.now(),
): Omit<Continuation, 'userId' | 'pending'> | null {
  const [payload, signature] = token.split('.')
  if (!payload || !signature) return null
  const expected = Buffer.from(sign(payload))
  const given = Buffer.from(signature)
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as {
      u: string
      p: string[]
      r: number
      k: string | null
      l: boolean
      e: number
    }
    const ids = [...pending].sort()
    if (data.u !== userId || data.e < now) return null
    if (data.p.length !== ids.length || data.p.some((id, i) => id !== ids[i])) return null
    return { round: data.r, periodKey: data.k, limited: data.l }
  } catch {
    return null
  }
}
