import type { EchoRecord } from '@/features/journal/contracts'
import { moodFamily, parseColor, type MoodFamily } from './color'
import { WEEKDAYS } from './days'

type Entry = Pick<EchoRecord, 'createdAt' | 'semanticColor'>

export interface InnerForecast {
  weekday: (typeof WEEKDAYS)[number]
  brightness: number
  family: MoodFamily
  confidence: number
  sky: string
  note: string
}

export const MIN_FORECAST_ENTRIES = 5

const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length

function sky(brightness: number): string {
  if (brightness >= 74) return 'Clear skies'
  if (brightness >= 68) return 'Sun through thin cloud'
  if (brightness >= 61) return 'Low mist'
  return 'Heavy cloud'
}

/**
 * A playful, transparent "inner weather" forecast: the writer's baseline brightness,
 * nudged by how they usually feel on the target weekday and by recent momentum.
 */
export function forecastMood(entries: Entry[], target: Date): InnerForecast | null {
  const points = entries
    .map((e) => ({
      at: new Date(e.createdAt),
      color: e.semanticColor,
      l: parseColor(e.semanticColor)?.l,
    }))
    .filter((p): p is { at: Date; color: string; l: number } => p.l !== undefined)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
  if (points.length < MIN_FORECAST_ENTRIES) return null

  const recent = points.slice(-30)
  const baseline = average(recent.map((p) => p.l))

  const sameDay = points.filter((p) => p.at.getDay() === target.getDay())
  const weekdayEffect = sameDay.length >= 2 ? average(sameDay.map((p) => p.l)) - baseline : 0

  let ema = recent[0].l
  for (const p of recent.slice(-7)) ema = 0.5 * p.l + 0.5 * ema
  const momentum = ema - baseline

  const brightness = Math.round(baseline + 0.7 * weekdayEffect + 0.3 * momentum)
  const familyPool = (sameDay.length >= 2 ? sameDay : recent.slice(-7)).map((p) =>
    moodFamily(p.color),
  )
  const counts = new Map<MoodFamily, number>()
  familyPool.forEach((f) => counts.set(f, (counts.get(f) ?? 0) + 1))
  const family = [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]

  const confidence = Math.min(0.9, 0.3 + points.length / 60 + (sameDay.length >= 2 ? 0.15 : 0))
  const weekday = WEEKDAYS[target.getDay()]
  const direction =
    weekdayEffect <= -3
      ? `${weekday}s tend to sit heavier for you. Plan something gentle.`
      : weekdayEffect >= 3
        ? `${weekday}s usually open up for you. Leave room for it.`
        : momentum <= -3
          ? 'Your last few days have dimmed. Be soft with the morning.'
          : momentum >= 3
            ? 'You have been brightening lately. Let it carry.'
            : 'Steady weather. A good day to notice small things.'

  return {
    weekday,
    brightness,
    family,
    confidence: Math.round(confidence * 100) / 100,
    sky: sky(brightness),
    note: direction,
  }
}
