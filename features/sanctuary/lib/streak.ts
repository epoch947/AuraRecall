import { addDays, dayKey, startOfDay } from './days'

export interface StreakSummary {
  current: number
  longest: number
  todayDone: boolean
  graceUsed: number
  activeDays: number
}

/**
 * Counts consecutive journaling days ending today (or yesterday while today is
 * still open). Grace tokens bridge missed days without adding to the count.
 */
export function computeStreak(
  timestamps: string[],
  { today = new Date(), graceTokens = 0 }: { today?: Date; graceTokens?: number } = {},
): StreakSummary {
  const days = new Set(timestamps.map((t) => dayKey(t)))
  const sorted = [...days].sort()
  const todayDone = days.has(dayKey(today))
  const earliest = sorted[0]

  let current = 0
  let graceUsed = 0
  let pendingGrace = 0 // only spent once a real day is reached beyond the gap
  let cursor = startOfDay(todayDone ? today : addDays(today, -1))

  while (earliest && dayKey(cursor) >= earliest) {
    if (days.has(dayKey(cursor))) {
      current++
      graceUsed += pendingGrace
      pendingGrace = 0
    } else if (graceUsed + pendingGrace < graceTokens) {
      pendingGrace++
    } else {
      break
    }
    cursor = addDays(cursor, -1)
  }

  let longest = 0
  let run = 0
  let previous: Date | null = null
  for (const key of sorted) {
    const date = new Date(`${key}T00:00:00`)
    run = previous && dayKey(addDays(previous, 1)) === key ? run + 1 : 1
    longest = Math.max(longest, run)
    previous = date
  }

  return {
    current,
    longest: Math.max(longest, current),
    todayDone,
    graceUsed,
    activeDays: days.size,
  }
}

export interface CalendarCell {
  key: string
  date: Date
  color: string | null
  count: number
  isFuture: boolean
}

/** Week columns (Sunday-first) covering the last `weeks` weeks, each day tinted by its latest echo. */
export function buildMoodCalendar(
  echoes: { createdAt: string; semanticColor: string }[],
  { weeks = 12, today = new Date() }: { weeks?: number; today?: Date } = {},
): CalendarCell[][] {
  const byDay = new Map<string, { color: string; count: number; at: string }>()
  for (const echo of echoes) {
    const key = dayKey(echo.createdAt)
    const existing = byDay.get(key)
    if (!existing || echo.createdAt > existing.at) {
      byDay.set(key, {
        color: echo.semanticColor,
        count: (existing?.count ?? 0) + 1,
        at: echo.createdAt,
      })
    } else {
      existing.count++
    }
  }

  const end = startOfDay(today)
  const start = addDays(end, -end.getDay() - weeks * 7)
  const columns: CalendarCell[][] = []
  for (let w = 0; w <= weeks; w++) {
    const column: CalendarCell[] = []
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d)
      const key = dayKey(date)
      const entry = byDay.get(key)
      column.push({
        key,
        date,
        color: entry?.color ?? null,
        count: entry?.count ?? 0,
        isFuture: date > end,
      })
    }
    if (column.some((cell) => !cell.isFuture) || w === 0) columns.push(column)
  }
  return columns
}
