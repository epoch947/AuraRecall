import { addDays, dayKey, startOfDay } from './days'

export const MAX_PER_WEEK = 3
/** Days of check-ins that make an intention "kept" for its week. */
export const KEPT_AFTER = 4

export interface Intention {
  id: string
  text: string
  /** ISO week, e.g. `2026-W51`. */
  week: string
  createdAt: string
  /** Local days (`YYYY-MM-DD`) the person checked in. */
  checkIns: string[]
  source: 'self' | 'coach'
}

/** ISO-8601 week of a local date: weeks start on Monday; week 1 holds the year's first Thursday. */
export function isoWeekKey(date: Date): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const weekday = (utc.getUTCDay() + 6) % 7 // Monday = 0
  utc.setUTCDate(utc.getUTCDate() - weekday + 3) // Thursday of this week decides the year
  const year = utc.getUTCFullYear()
  const firstThursday = new Date(Date.UTC(year, 0, 4))
  firstThursday.setUTCDate(firstThursday.getUTCDate() - ((firstThursday.getUTCDay() + 6) % 7) + 3)
  const week = 1 + Math.round((utc.getTime() - firstThursday.getTime()) / (7 * 86_400_000))
  return `${year}-W${String(week).padStart(2, '0')}`
}

const mondayOf = (date: Date) => addDays(startOfDay(date), -((date.getDay() + 6) % 7))

const newId = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2)

export function addIntention(
  list: Intention[],
  rawText: string,
  now: Date,
  source: Intention['source'],
): { list: Intention[]; error: string | null } {
  const text = rawText.replace(/\s+/g, ' ').trim()
  if (text.length < 3) return { list, error: 'That is a little short; name it in a few words.' }
  if (text.length > 120) return { list, error: 'Keep it under 120 characters.' }
  const week = isoWeekKey(now)
  const thisWeek = list.filter((i) => i.week === week)
  if (thisWeek.length >= MAX_PER_WEEK)
    return { list, error: 'You are holding three intentions this week; that is plenty.' }
  if (thisWeek.some((i) => i.text.toLowerCase() === text.toLowerCase()))
    return { list, error: 'You already hold that one.' }
  const intention: Intention = {
    id: newId(),
    text,
    week,
    createdAt: now.toISOString(),
    checkIns: [],
    source,
  }
  return { list: [...list, intention], error: null }
}

/** Marks a day as kept. Idempotent; ignored outside the intention's own week. */
export function checkIn(list: Intention[], id: string, day: Date): Intention[] {
  const key = dayKey(day)
  return list.map((i) =>
    i.id !== id || i.week !== isoWeekKey(day) || i.checkIns.includes(key)
      ? i
      : { ...i, checkIns: [...i.checkIns, key].sort() },
  )
}

export function uncheck(list: Intention[], id: string, day: Date): Intention[] {
  const key = dayKey(day)
  return list.map((i) =>
    i.id === id ? { ...i, checkIns: i.checkIns.filter((k) => k !== key) } : i,
  )
}

const kept = (i: Intention) => i.checkIns.length >= KEPT_AFTER

export interface WeekSummary {
  week: string
  items: (Intention & { checked: number; completion: number; doneToday: boolean })[]
  /** Consecutive weeks (back from this one) with at least one kept intention. */
  keptStreak: number
}

export function weekSummary(list: Intention[], now: Date): WeekSummary {
  const week = isoWeekKey(now)
  const elapsed = Math.min(
    7,
    Math.round((startOfDay(now).getTime() - mondayOf(now).getTime()) / 86_400_000) + 1,
  )
  const today = dayKey(now)
  const items = list
    .filter((i) => i.week === week)
    .map((i) => ({
      ...i,
      checked: i.checkIns.length,
      completion: Math.min(1, i.checkIns.length / elapsed),
      doneToday: i.checkIns.includes(today),
    }))

  const weekKept = (key: string) => list.some((i) => i.week === key && kept(i))
  let keptStreak = weekKept(week) ? 1 : 0
  for (
    let cursor = addDays(mondayOf(now), -7);
    weekKept(isoWeekKey(cursor));
    cursor = addDays(cursor, -7)
  ) {
    keptStreak++
  }
  return { week, items, keptStreak }
}
