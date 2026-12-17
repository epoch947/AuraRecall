export const PLAN_IDS = ['FREE', 'PLUS'] as const
export type PlanId = (typeof PLAN_IDS)[number]

export type QuotaPeriod = 'day' | 'week' | 'month' | 'lifetime'

/** `limit: 0` locks a feature, `null` makes it unlimited. */
export interface Quota {
  limit: number | null
  period: QuotaPeriod
}

export const FEATURES = [
  'visualEcho',
  'reflection',
  'moonReport',
  'askArchive',
  'voice',
  'forecast',
  'vaultBackup',
  'echoBook',
  'themes',
  'graceDays',
  'capsules',
  'kindred',
  'premiumPrompts',
  'libraryPicks',
  'triggers',
  'sessionPrep',
] as const
export type Feature = (typeof FEATURES)[number]

/** Features consumed per use on the server. The rest are capability checks. */
export const METERED_FEATURES = [
  'visualEcho',
  'reflection',
  'moonReport',
  'askArchive',
  'voice',
] as const satisfies readonly Feature[]
export type MeteredFeature = (typeof METERED_FEATURES)[number]

const q = (limit: number | null, period: QuotaPeriod = 'lifetime'): Quota => ({ limit, period })

export const PLAN_CATALOG: Record<PlanId, Record<Feature, Quota>> = {
  FREE: {
    visualEcho: q(3, 'week'),
    reflection: q(10, 'day'),
    moonReport: q(1, 'month'),
    askArchive: q(3),
    voice: q(0),
    forecast: q(0),
    vaultBackup: q(0),
    echoBook: q(0),
    themes: q(0),
    graceDays: q(0, 'month'),
    capsules: q(1),
    kindred: q(1),
    premiumPrompts: q(0),
    libraryPicks: q(0),
    // The limit is how many trigger patterns are shown.
    triggers: q(1),
    sessionPrep: q(0),
  },
  PLUS: {
    visualEcho: q(60, 'month'),
    reflection: q(50, 'day'),
    moonReport: q(20, 'month'),
    askArchive: q(200, 'month'),
    voice: q(120, 'month'),
    forecast: q(null),
    vaultBackup: q(null),
    echoBook: q(null),
    themes: q(null),
    graceDays: q(2, 'month'),
    capsules: q(null),
    kindred: q(8),
    premiumPrompts: q(null),
    libraryPicks: q(null),
    triggers: q(null),
    sessionPrep: q(null),
  },
}

export const PRICING = {
  currency: 'USD',
  month: { amount: 5.99, label: '$5.99', per: 'month' },
  year: { amount: 47.99, label: '$47.99', per: 'year', monthlyEquivalent: '$4.00', saving: '33%' },
  trialDays: 7,
} as const

export type BillingInterval = 'month' | 'year'

export function quotaFor(plan: PlanId, feature: Feature): Quota {
  return PLAN_CATALOG[plan][feature]
}

export function canUse(plan: PlanId, feature: Feature): boolean {
  return quotaFor(plan, feature).limit !== 0
}

export function limitOf(plan: PlanId, feature: Feature): number {
  return quotaFor(plan, feature).limit ?? Number.POSITIVE_INFINITY
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function isoWeek(date: Date): { year: number; week: number } {
  const day = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
  const weekday = day.getUTCDay() || 7
  day.setUTCDate(day.getUTCDate() + 4 - weekday)
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1)
  return {
    year: day.getUTCFullYear(),
    week: Math.ceil(((day.getTime() - yearStart) / 86_400_000 + 1) / 7),
  }
}

/** UTC bucket a usage event falls into, e.g. `D2026-12-16`, `W2026-51`, `M2026-12`, `L`. */
export function periodKey(period: QuotaPeriod, now: Date): string {
  const y = now.getUTCFullYear()
  const m = pad(now.getUTCMonth() + 1)
  switch (period) {
    case 'day':
      return `D${y}-${m}-${pad(now.getUTCDate())}`
    case 'week': {
      const { year, week } = isoWeek(now)
      return `W${year}-${pad(week)}`
    }
    case 'month':
      return `M${y}-${m}`
    case 'lifetime':
      return 'L'
  }
}

/** First instant of the next bucket, or null for lifetime quotas. */
export function periodResetsAt(period: QuotaPeriod, now: Date): Date | null {
  const y = now.getUTCFullYear()
  const m = now.getUTCMonth()
  const d = now.getUTCDate()
  switch (period) {
    case 'day':
      return new Date(Date.UTC(y, m, d + 1))
    case 'week': {
      const weekday = now.getUTCDay() || 7
      return new Date(Date.UTC(y, m, d + 8 - weekday))
    }
    case 'month':
      return new Date(Date.UTC(y, m + 1, 1))
    case 'lifetime':
      return null
  }
}
