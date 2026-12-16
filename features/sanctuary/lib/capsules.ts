import { z } from 'zod'

export const capsuleSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string(),
  openAt: z.string(),
  title: z.string().trim().min(1).max(80),
  body: z.string().trim().min(1).max(5000),
  color: z.string().max(100),
  openedAt: z.string().nullable().default(null),
})
export type Capsule = z.infer<typeof capsuleSchema>

export type CapsuleState = 'sealed' | 'ready' | 'opened'

export function capsuleState(capsule: Capsule, now = new Date()): CapsuleState {
  if (capsule.openedAt) return 'opened'
  return new Date(capsule.openAt) <= now ? 'ready' : 'sealed'
}

/** Free writers keep one capsule sealed at a time; opened capsules no longer count. */
export function canSealAnother(
  capsules: Capsule[],
  limit: number | null,
  now = new Date(),
): boolean {
  if (limit === null) return true
  return capsules.filter((c) => capsuleState(c, now) !== 'opened').length < limit
}

export function timeUntil(openAt: string, now = new Date()): string {
  const ms = new Date(openAt).getTime() - now.getTime()
  if (ms <= 0) return 'ready to open'
  const days = Math.ceil(ms / 86_400_000)
  if (days >= 365) return `opens in ${Math.round(days / 365)} year${days >= 730 ? 's' : ''}`
  if (days >= 60) return `opens in ${Math.round(days / 30)} months`
  return `opens in ${days} day${days === 1 ? '' : 's'}`
}

export const CAPSULE_PRESETS = [
  { label: '1 month', days: 30 },
  { label: '3 months', days: 91 },
  { label: '6 months', days: 182 },
  { label: '1 year', days: 365 },
] as const
