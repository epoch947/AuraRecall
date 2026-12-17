import { describe, expect, it } from 'vitest'
import { findTriggers, MIN_ENTRIES } from './triggers'

const HEAVY = 'hsl(258, 18%, 40%)'
const RESTLESS = 'hsl(48, 46%, 64%)'
const CALM = 'hsl(185, 20%, 70%)'
const WARM = 'hsl(30, 40%, 72%)'
let n = 0
const e = (originalText: string, semanticColor: string) => ({
  id: `e${++n}`,
  createdAt: new Date(Date.UTC(2026, 11, 1 + n)).toISOString(),
  originalText,
  semanticColor,
})

const journal = [
  e('Another deadline tonight, inbox overflowing.', HEAVY),
  e('Deadline moved up again, the manager was tense.', RESTLESS),
  e('The deadline is tomorrow and I feel behind.', HEAVY),
  e('Deadline stress, skipped lunch.', RESTLESS),
  e('Walked by the river after dinner, slow and quiet.', CALM),
  e('Sunday river walk with my sister, sun on the water.', WARM),
  e('Read on the balcony, river breeze, early night.', CALM),
  e('Cooked soup, called mum, a soft ordinary day.', WARM),
  e('Gym in the morning, fine afternoon.', CALM),
  e('Meetings all day, nothing special.', HEAVY),
  e('Rainy commute, podcasts, fine.', CALM),
  e('Garden work, tired but content.', WARM),
]

describe('trigger finder', () => {
  it('surfaces the word that keeps coming up on hard days', () => {
    const result = findTriggers(journal)
    expect(result.ready).toBe(true)
    expect(result.hard[0]).toMatchObject({ term: 'deadline', count: 4, hardCount: 4 })
    expect(result.hard[0].lift).toBeGreaterThan(1.25)
  })

  it('and the one that keeps coming up on lighter days', () => {
    expect(findTriggers(journal).light[0]).toMatchObject({ term: 'river', count: 3 })
  })

  it(`waits for at least ${MIN_ENTRIES} entries`, () => {
    const early = findTriggers(journal.slice(0, MIN_ENTRIES - 1))
    expect(early).toMatchObject({ ready: false, hard: [], light: [] })
  })

  it('ignores stopwords and words that appear only once or twice', () => {
    const terms = [...findTriggers(journal).hard, ...findTriggers(journal).light].map((t) => t.term)
    expect(terms).not.toContain('the')
    expect(terms).not.toContain('manager')
    expect(terms).not.toContain('soup')
  })

  it('prefers more evidence: six of six beats three of three', () => {
    const many = [
      ...Array.from({ length: 6 }, () => e('commute chaos', HEAVY)),
      ...Array.from({ length: 3 }, () => e('printer jam', HEAVY)),
      ...Array.from({ length: 9 }, () => e('lovely quiet morning', CALM)),
    ]
    const hard = findTriggers(many).hard.map((t) => t.term)
    expect(hard.indexOf('commute')).toBeLessThan(hard.indexOf('printer'))
  })

  it('works for Chinese entries too', () => {
    const zh = [
      ...Array.from({ length: 4 }, () => e('加班到很晚，项目截止日期又提前了', HEAVY)),
      ...Array.from({ length: 4 }, () => e('周末去公园散步，心情很好', CALM)),
      ...Array.from({ length: 3 }, () => e('普通的一天，吃了面条', WARM)),
    ]
    const result = findTriggers(zh)
    expect(result.hard.map((t) => t.term).join(' ')).toMatch(/加班|截止|项目/)
    expect(result.light.map((t) => t.term).join(' ')).toMatch(/公园|散步|周末/)
  })
})
