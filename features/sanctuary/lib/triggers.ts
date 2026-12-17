import { moodFamily } from './color'
import { tokenize } from './text'

/** Below this, any "pattern" would be noise. */
export const MIN_ENTRIES = 10
/** A theme must appear in at least this many entries to count. */
const MIN_SUPPORT = 3
/** How much more often than usual a theme must appear on one side to be reported. */
const MIN_LIFT = 1.25
const TOP = 5

export interface Trigger {
  term: string
  /** Entries containing the term. */
  count: number
  /** Of those, how many were hard days (or light days, on the light side). */
  hardCount: number
  /** P(side | term) / P(side), Laplace-smoothed. */
  lift: number
}

export interface TriggerReport {
  ready: boolean
  entries: number
  hardDays: number
  lightDays: number
  hard: Trigger[]
  light: Trigger[]
}

interface Entry {
  originalText: string
  semanticColor: string
}

type Side = 'hard' | 'light' | 'neutral'
const sideOf = (color: string): Side => {
  const family = moodFamily(color)
  if (family === 'heavy' || family === 'restless') return 'hard'
  if (family === 'calm' || family === 'warm') return 'light'
  return 'neutral'
}

/** Each entry's distinct themes: words, plus adjacent-word pairs for Latin text. */
function themes(text: string): Set<string> {
  const words = tokenize(text)
  const latin = words.filter((w) => /^[a-z]/.test(w))
  const pairs = latin.slice(1).map((w, i) => `${latin[i]} ${w}`)
  return new Set([...words, ...pairs])
}

/**
 * Association-rule style pattern finding (support and lift, as in
 * market-basket analysis): which themes show up unusually often on hard days
 * (heavy, restless) or light days (calm, warm). Smoothing means one or two
 * coincidences never outrank steady evidence. Runs entirely on the device.
 */
export function findTriggers(entries: Entry[]): TriggerReport {
  const sides = entries.map((e) => sideOf(e.semanticColor))
  const hardDays = sides.filter((s) => s === 'hard').length
  const lightDays = sides.filter((s) => s === 'light').length
  const base = { entries: entries.length, hardDays, lightDays }
  if (entries.length < MIN_ENTRIES) return { ready: false, ...base, hard: [], light: [] }

  const stats = new Map<string, { count: number; hard: number; light: number }>()
  entries.forEach((entry, i) => {
    for (const term of themes(entry.originalText)) {
      const s = stats.get(term) ?? { count: 0, hard: 0, light: 0 }
      s.count++
      if (sides[i] === 'hard') s.hard++
      if (sides[i] === 'light') s.light++
      stats.set(term, s)
    }
  })

  const n = entries.length
  const rank = (side: 'hard' | 'light'): Trigger[] => {
    const sideTotal = side === 'hard' ? hardDays : lightDays
    const prior = (sideTotal + 1) / (n + 2)
    const candidates = [...stats]
      .map(([term, s]) => {
        const hits = side === 'hard' ? s.hard : s.light
        return { term, count: s.count, hardCount: hits, lift: (hits + 1) / (s.count + 2) / prior }
      })
      .filter((t) => t.count >= MIN_SUPPORT && t.hardCount >= 2 && t.lift >= MIN_LIFT)
      .sort((a, b) => b.lift - a.lift || b.count - a.count || a.term.localeCompare(b.term))

    // Drop a theme that only restates a stronger one ("deadline" vs "deadline tomorrow").
    const kept: Trigger[] = []
    for (const t of candidates) {
      const overlaps = kept.some(
        (k) => (k.term.includes(t.term) || t.term.includes(k.term)) && k.count >= t.count,
      )
      if (!overlaps) kept.push({ ...t, lift: Number(t.lift.toFixed(2)) })
      if (kept.length === TOP) break
    }
    return kept
  }

  return { ready: true, ...base, hard: rank('hard'), light: rank('light') }
}
