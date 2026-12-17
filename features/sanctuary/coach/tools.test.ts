import { describe, expect, it } from 'vitest'
import type { EchoRecord } from '@/features/journal/contracts'
import { MAX_TOOL_RESULT } from './contract'
import { runClientTool } from './tools'

const now = new Date('2026-12-17T12:00:00Z')
const day = 86_400_000
const echo = (i: number, text: string, color = 'hsl(220, 25%, 60%)'): EchoRecord => ({
  id: `e${i}`,
  createdAt: new Date(now.getTime() - i * day).toISOString(),
  originalText: text,
  semanticColor: color,
  weather: 'Clear',
  imageUrl: null,
  insight: 'What would you set down?',
})
const long = 'The deadline at work kept me up again. '.repeat(40)
const echoes = [
  echo(1, long),
  echo(2, 'A calm walk by the river.'),
  echo(3, 'Deadline panic, then pizza.'),
  ...Array.from({ length: 20 }, (_, i) => echo(i + 4, `ordinary day ${i}`)),
]
const call = (name: string, args: Record<string, unknown> = {}) => ({ id: 'c1', name, args })

describe('search_journal', () => {
  it('returns at most the requested number of short, dated excerpts, never whole entries', () => {
    const { content } = runClientTool(
      call('search_journal', { query: 'deadline work', limit: 6 }),
      { echoes, now },
    )
    const data = JSON.parse(content) as { excerpts: { date: string; text: string; mood: string }[] }
    expect(data.excerpts.length).toBeGreaterThan(0)
    expect(data.excerpts.length).toBeLessThanOrEqual(6)
    expect(data.excerpts[0].date).toBe('2026-12-16')
    for (const e of data.excerpts) expect(e.text.length).toBeLessThanOrEqual(280)
    expect(content).not.toContain(long)
    expect(content.length).toBeLessThanOrEqual(MAX_TOOL_RESULT)
  })

  it('clamps an oversized limit and rejects malformed arguments', () => {
    const many = JSON.parse(
      runClientTool(call('search_journal', { query: 'day', limit: 50 }), { echoes, now }).content,
    )
    expect(many.error).toBeTruthy()
    const missing = JSON.parse(runClientTool(call('search_journal', {}), { echoes, now }).content)
    expect(missing.error).toBeTruthy()
  })
})

describe('mood_summary', () => {
  it('shares only aggregates for the requested window', () => {
    const { content } = runClientTool(call('mood_summary', { weeks: 1 }), { echoes, now })
    const data = JSON.parse(content)
    expect(data.entries).toBe(7)
    expect(data.families.reduce((t: number, f: { share: number }) => t + f.share, 0)).toBeCloseTo(1)
    expect(data.streak.current).toBeGreaterThan(0)
    expect(content).not.toMatch(/deadline|river|pizza/i)
  })
})

describe('find_triggers', () => {
  it('shares at most three themes per side and no journal text', () => {
    const hard = 'hsl(258, 18%, 40%)'
    const journal = [
      ...Array.from({ length: 5 }, (_, i) =>
        echo(i + 1, 'Deadline stress again, inbox full', hard),
      ),
      ...Array.from({ length: 6 }, (_, i) =>
        echo(i + 10, 'Slow river walk, quiet evening', 'hsl(185, 20%, 70%)'),
      ),
    ]
    const data = JSON.parse(runClientTool(call('find_triggers'), { echoes: journal, now }).content)
    expect(data.ready).toBe(true)
    const terms = data.hard.map((t: { term: string }) => t.term)
    expect(terms).toContain('deadline')
    expect(terms).not.toContain('again')
    expect(data.hard.length).toBeLessThanOrEqual(3)
    expect(data.light.length).toBeLessThanOrEqual(3)
    expect(JSON.stringify(data)).not.toContain('inbox full')
  })
})

describe('unknown tools', () => {
  it('answer with an error instead of throwing', () => {
    expect(
      JSON.parse(runClientTool(call('delete_everything'), { echoes, now }).content).error,
    ).toMatch(/unknown/i)
  })
})
