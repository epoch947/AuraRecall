import { describe, expect, it } from 'vitest'
import { moodFamily, parseColor } from './color'
import { forecastMood, MIN_FORECAST_ENTRIES } from './forecast'
import { computeInsights } from './insights'
import { dailyPrompt, PROMPT_DECKS } from './prompts'
import { searchEntries } from './retrieval'
import { tokenize } from './text'

describe('color and mood families', () => {
  it('parses the hsl and hex formats the journal stores', () => {
    expect(parseColor('hsl(210, 22%, 63%)')).toEqual({ h: 210, s: 22, l: 63 })
    expect(parseColor('#ff0000')).toEqual({ h: 0, s: 100, l: 50 })
    expect(parseColor('#B9B99D')?.l).toBe(67)
    expect(parseColor('nonsense')).toBeNull()
  })

  it('classifies the local mood map into families', () => {
    expect(moodFamily('hsl(180, 20%, 75%)')).toBe('calm')
    expect(moodFamily('hsl(220, 25%, 60%)')).toBe('melancholy')
    expect(moodFamily('hsl(35, 38%, 74%)')).toBe('warm')
    expect(moodFamily('hsl(50, 45%, 66%)')).toBe('restless')
    expect(moodFamily('hsl(260, 20%, 50%)')).toBe('heavy')
  })
})

describe('tokenizer', () => {
  it('keeps meaningful latin words and segments CJK into real words', () => {
    expect(tokenize("Today I felt the rain's weight, and the rain stayed")).toEqual([
      'rain',
      'weight',
      'rain',
      'stayed',
    ])
    expect(tokenize('下雨天很孤独')).toEqual(['下雨天', '孤独'])
    expect(tokenize('一个人在咖啡馆写东西，很安静')).toEqual(['咖啡', '东西', '安静'])
  })
})

const entry = (
  daysAgo: number,
  color: string,
  text = 'quiet morning',
  weather = 'Rain · 12°C',
) => ({
  id: String(daysAgo),
  createdAt: new Date(2026, 11, 16 - daysAgo, 9).toISOString(),
  semanticColor: color,
  originalText: text,
  weather,
  insight: '',
  imageUrl: null,
})

describe('insights', () => {
  it('summarises families, weekday brightness, words and weather', () => {
    const entries = [
      entry(0, 'hsl(180, 20%, 75%)', 'calm walk by the river', 'Clear Sky · 8°C'),
      entry(1, 'hsl(180, 20%, 70%)', 'river light again', 'Clear Sky · 9°C'),
      entry(2, 'hsl(260, 20%, 50%)', 'heavy meeting at work', 'Rain · 7°C'),
    ]
    const insights = computeInsights(entries)
    expect(insights.total).toBe(3)
    expect(insights.families.reduce((sum, f) => sum + f.share, 0)).toBeCloseTo(1)
    expect(insights.dominant).toBe('calm')
    expect(insights.topWords[0]).toEqual({ word: 'river', count: 2 })
    expect(insights.weather[0]).toEqual({ label: 'Clear Sky', count: 2, family: 'calm' })
    expect(insights.brightestDay).toBe('Wed')
  })

  it('handles an empty archive', () => {
    expect(computeInsights([])).toMatchObject({ total: 0, dominant: null, brightestDay: null })
  })
})

describe('inner forecast', () => {
  it('needs enough history', () => {
    const few = Array.from({ length: MIN_FORECAST_ENTRIES - 1 }, (_, i) =>
      entry(i, 'hsl(180, 20%, 75%)'),
    )
    expect(forecastMood(few, new Date())).toBeNull()
  })

  it('learns that Mondays sit heavier than Wednesdays', () => {
    const history = Array.from({ length: 42 }, (_, i) => {
      const date = new Date(2026, 11, 16 - i, 9)
      return {
        createdAt: date.toISOString(),
        semanticColor: date.getDay() === 1 ? 'hsl(260, 20%, 52%)' : 'hsl(185, 20%, 76%)',
      }
    })
    const monday = forecastMood(history, new Date(2026, 11, 21))!
    const wednesday = forecastMood(history, new Date(2026, 11, 23))!
    expect(monday.weekday).toBe('Mon')
    expect(monday.brightness).toBeLessThan(wednesday.brightness)
    expect(monday.family).toBe('heavy')
    expect(monday.note).toMatch(/Mons tend to sit heavier/)
    expect(wednesday.sky).toBe('Clear skies')
    expect(monday.confidence).toBeLessThanOrEqual(0.9)
  })
})

describe('archive retrieval', () => {
  const archive = [
    entry(5, '#aaaaaa', 'Argued with my sister about the move. Felt small.'),
    entry(4, '#aaaaaa', 'Long run along the river, lungs burning, mind clear.'),
    entry(3, '#aaaaaa', '和妈妈打电话，聊到搬家的事，心里很乱。'),
    entry(2, '#aaaaaa', 'Sister called to apologise. We laughed about the move.'),
  ]

  it('ranks entries by relevance in English and Chinese', () => {
    expect(
      searchEntries(archive, 'what happened with my sister?', 2)
        .map((e) => e.id)
        .sort(),
    ).toEqual(['2', '5'])
    expect(searchEntries(archive, 'did my sister apologise?', 1)[0].id).toBe('2')
    expect(searchEntries(archive, '搬家让我焦虑吗', 1)[0].id).toBe('3')
  })

  it('falls back to the most recent entries when nothing matches', () => {
    expect(searchEntries(archive, 'zebra', 2).map((e) => e.id)).toEqual(['2', '3'])
  })
})

describe('daily prompts', () => {
  it('is stable per day and draws a different prompt with an offset', () => {
    expect(dailyPrompt('2026-12-16')).toEqual(dailyPrompt('2026-12-16'))
    expect(dailyPrompt('2026-12-16', { offset: 1 }).id).not.toBe(dailyPrompt('2026-12-16').id)
  })

  it('only serves free decks until Aura+ unlocks them', () => {
    for (let d = 1; d <= 28; d++) {
      expect(dailyPrompt(`2026-02-${String(d).padStart(2, '0')}`).deckId).toBe('still-water')
    }
    expect(dailyPrompt('2026-12-16', { deckId: 'shadow' }).deckId).toBe('still-water')
    expect(dailyPrompt('2026-12-16', { premiumUnlocked: true, deckId: 'shadow' }).deckId).toBe(
      'shadow',
    )
    expect(PROMPT_DECKS.filter((d) => d.plus)).toHaveLength(6)
  })
})
