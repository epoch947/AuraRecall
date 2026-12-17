import type { EchoRecord } from '@/features/journal/contracts'
import { moodFamily, type MoodFamily } from './color'
import { addDays, dayKey, startOfDay } from './days'
import { computeInsights, type Insights } from './insights'
import { KEPT_AFTER, type Intention } from './intentions'
import { findTriggers, type TriggerReport } from './triggers'

export const PREP_WEEKS = [2, 4, 8] as const
const MAX_QUESTIONS = 8
const MAX_QUESTION_CHARS = 280

export interface SessionPrep {
  from: string
  to: string
  weeks: number
  entries: number
  families: Insights['families']
  dominant: MoodFamily | null
  weekdays: Insights['weekdays']
  brightestDay: Insights['brightestDay']
  triggers: Pick<TriggerReport, 'ready' | 'hard' | 'light'>
  intentions: {
    total: number
    kept: number
    items: { text: string; checkIns: number; kept: boolean }[]
  }
  selected: { id: string; date: string; mood: MoodFamily; text: string; insight: string }[]
  questions: string[]
}

/**
 * Everything for a printable session summary, built on the device. Journal
 * text appears only for entries the person explicitly selected.
 */
export function buildSessionPrep(input: {
  echoes: EchoRecord[]
  intentions: Intention[]
  weeks: number
  selectedIds: string[]
  questions: string[]
  now: Date
}): SessionPrep {
  const from = startOfDay(addDays(input.now, -input.weeks * 7))
  const inRange = input.echoes.filter((e) => new Date(e.createdAt) >= from)
  const insights = computeInsights(inRange)
  const triggers = findTriggers(inRange)
  const chosen = new Set(input.selectedIds)
  const intentions = input.intentions.filter((i) => new Date(i.createdAt) >= from)

  return {
    from: dayKey(from),
    to: dayKey(input.now),
    weeks: input.weeks,
    entries: inRange.length,
    families: insights.families,
    dominant: insights.dominant,
    weekdays: insights.weekdays,
    brightestDay: insights.brightestDay,
    triggers: {
      ready: triggers.ready,
      hard: triggers.hard.slice(0, 3),
      light: triggers.light.slice(0, 3),
    },
    intentions: {
      total: intentions.length,
      kept: intentions.filter((i) => i.checkIns.length >= KEPT_AFTER).length,
      items: intentions.map((i) => ({
        text: i.text,
        checkIns: i.checkIns.length,
        kept: i.checkIns.length >= KEPT_AFTER,
      })),
    },
    selected: inRange
      .filter((e) => chosen.has(e.id))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
      .map((e) => ({
        id: e.id,
        date: dayKey(e.createdAt),
        mood: moodFamily(e.semanticColor),
        text: e.originalText,
        insight: e.insight,
      })),
    questions: input.questions
      .map((q) => q.replace(/\s+/g, ' ').trim().slice(0, MAX_QUESTION_CHARS))
      .filter(Boolean)
      .slice(0, MAX_QUESTIONS),
  }
}
