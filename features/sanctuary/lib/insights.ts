import type { EchoRecord } from '@/features/journal/contracts'
import { MOOD_FAMILIES, moodFamily, parseColor, type MoodFamily } from './color'
import { WEEKDAYS } from './days'
import { tokenize } from './text'

type Entry = Pick<EchoRecord, 'createdAt' | 'semanticColor' | 'originalText' | 'weather'>

export interface Insights {
  total: number
  families: { family: MoodFamily; count: number; share: number }[]
  dominant: MoodFamily | null
  weekdays: { day: (typeof WEEKDAYS)[number]; count: number; brightness: number | null }[]
  brightestDay: (typeof WEEKDAYS)[number] | null
  topWords: { word: string; count: number }[]
  weather: { label: string; count: number; family: MoodFamily }[]
  averageLength: number
}

function mode<T>(values: T[]): T | null {
  const counts = new Map<T, number>()
  let best: T | null = null
  for (const value of values) {
    const next = (counts.get(value) ?? 0) + 1
    counts.set(value, next)
    if (best === null || next > (counts.get(best) ?? 0)) best = value
  }
  return best
}

export function computeInsights(entries: Entry[]): Insights {
  const total = entries.length
  const familyOf = entries.map((e) => moodFamily(e.semanticColor))

  const families = MOOD_FAMILIES.map((family) => {
    const count = familyOf.filter((f) => f === family).length
    return { family, count, share: total ? count / total : 0 }
  })

  const weekdays = WEEKDAYS.map((day, index) => {
    const lights = entries
      .filter((e) => new Date(e.createdAt).getDay() === index)
      .map((e) => parseColor(e.semanticColor)?.l)
      .filter((l): l is number => l !== undefined)
    return {
      day,
      count: lights.length,
      brightness: lights.length
        ? Math.round(lights.reduce((a, b) => a + b, 0) / lights.length)
        : null,
    }
  })
  const brightest = weekdays
    .filter((d) => d.brightness !== null)
    .sort((a, b) => (b.brightness ?? 0) - (a.brightness ?? 0))[0]

  const wordCounts = new Map<string, number>()
  for (const entry of entries) {
    for (const word of new Set(tokenize(entry.originalText))) {
      wordCounts.set(word, (wordCounts.get(word) ?? 0) + 1)
    }
  }
  const topWords = [...wordCounts.entries()]
    .filter(([, count]) => count > 1 || total < 4)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 12)
    .map(([word, count]) => ({ word, count }))

  const byWeather = new Map<string, MoodFamily[]>()
  entries.forEach((entry, i) => {
    const label = entry.weather.split('·')[0].trim() || 'Unknown'
    byWeather.set(label, [...(byWeather.get(label) ?? []), familyOf[i]])
  })
  const weather = [...byWeather.entries()]
    .map(([label, fams]) => ({ label, count: fams.length, family: mode(fams)! }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6)

  return {
    total,
    families,
    dominant: total ? families.reduce((a, b) => (b.count > a.count ? b : a)).family : null,
    weekdays,
    brightestDay: brightest?.day ?? null,
    topWords,
    weather,
    averageLength: total
      ? Math.round(entries.reduce((sum, e) => sum + e.originalText.length, 0) / total)
      : 0,
  }
}
