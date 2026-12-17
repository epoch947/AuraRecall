import { describe, expect, it } from 'vitest'
import { LIBRARY } from './catalog'
import { CRISIS_SLUG, crisisSearch, localLibrarySearch, picksFor } from './picks'

const day = 86_400_000
const now = new Date('2026-12-17T12:00:00Z')
const echo = (daysAgo: number, semanticColor: string, originalText = 'a day') => ({
  createdAt: new Date(now.getTime() - daysAgo * day).toISOString(),
  semanticColor,
  originalText,
})
const HEAVY = 'hsl(258, 18%, 40%)'
const RESTLESS = 'hsl(48, 46%, 64%)'
const WARM = 'hsl(30, 40%, 72%)'

describe('personalised picks', () => {
  it('leans on energy and kindness after heavy days', () => {
    const picks = picksFor([echo(1, HEAVY), echo(2, HEAVY), echo(3, WARM)], now)
    const tags = new Set(picks.flatMap((p) => p.tags))
    expect(picks).toHaveLength(3)
    expect(tags.has('energy') || tags.has('self-kindness') || tags.has('connection')).toBe(true)
  })

  it('leans on calming and grounding after restless days, and adds sleep when sleep comes up', () => {
    const picks = picksFor(
      [echo(1, RESTLESS, 'could not sleep again'), echo(2, RESTLESS), echo(4, RESTLESS)],
      now,
    )
    const tags = picks.flatMap((p) => p.tags)
    expect(tags.some((t) => t === 'calm' || t === 'grounding' || t === 'worry')).toBe(true)
    expect(tags).toContain('sleep')
  })

  it('only looks at the last two weeks and never recommends the crisis entry as a routine pick', () => {
    const picks = picksFor([echo(30, HEAVY), echo(40, HEAVY)], now)
    expect(picks).toHaveLength(3)
    expect(picks.map((p) => p.slug)).not.toContain('when-it-feels-too-much')
  })
})

describe('local search', () => {
  it('matches titles, summaries and tags without the server', () => {
    expect(localLibrarySearch('breathing')[0].slug).toBe('box-breathing')
    expect(localLibrarySearch('sleep').map((e) => e.slug)).toContain('sleep-wind-down')
    expect(localLibrarySearch('zzzz-nothing')).toEqual([])
    expect(localLibrarySearch('').length).toBe(LIBRARY.length)
  })
})

describe('crisis language in a library search', () => {
  it.each(['I want to end my life', 'thinking about suicide', '我不想活了', '有时候想伤害自己'])(
    'answers "%s" with the human-help entry alone',
    (query) => {
      expect(crisisSearch(query)?.map((e) => e.slug)).toEqual([CRISIS_SLUG])
    },
  )

  it.each(["I can't switch off at night", 'I feel overwhelmed at work', '工作压力好大'])(
    'leaves an everyday search like "%s" to normal ranking',
    (query) => {
      expect(crisisSearch(query)).toBeNull()
    },
  )

  it('points at a real entry that says to reach a person straight away', () => {
    const entry = LIBRARY.find((e) => e.slug === CRISIS_SLUG)
    expect(entry?.tags).toContain('support')
    expect(entry?.steps.join(' ')).toMatch(/emergency/i)
  })
})
