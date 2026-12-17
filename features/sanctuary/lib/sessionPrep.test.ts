import { describe, expect, it } from 'vitest'
import { computeInsights } from './insights'
import { addIntention, checkIn, type Intention } from './intentions'
import { buildSessionPrep } from './sessionPrep'

const now = new Date(2026, 11, 17, 12)
const day = 86_400_000
const echo = (daysAgo: number, text: string, color: string) => ({
  id: `e${daysAgo}`,
  createdAt: new Date(now.getTime() - daysAgo * day).toISOString(),
  originalText: text,
  semanticColor: color,
  weather: 'Clear',
  imageUrl: null,
  insight: 'What would you set down?',
})
const HEAVY = 'hsl(258, 18%, 40%)'
const CALM = 'hsl(185, 20%, 70%)'
const echoes = [
  echo(1, 'Deadline panic at work', HEAVY),
  echo(3, 'Quiet river walk', CALM),
  echo(9, 'Argument with my brother', HEAVY),
  echo(20, 'Old entry from last month', CALM),
]

describe('session prep', () => {
  it('summarises only the chosen range, with the same maths as Insights', () => {
    const prep = buildSessionPrep({
      echoes,
      intentions: [],
      weeks: 2,
      selectedIds: [],
      questions: [],
      now,
    })
    const inRange = echoes.filter((e) => e.id !== 'e20')
    expect(prep.entries).toBe(3)
    expect(prep.families).toEqual(computeInsights(inRange).families)
    expect(prep.from).toBe('2026-12-03')
    expect(prep.to).toBe('2026-12-17')
  })

  it('includes only entries the person selected, and only from the range', () => {
    const prep = buildSessionPrep({
      echoes,
      intentions: [],
      weeks: 2,
      selectedIds: ['e1', 'e20'],
      questions: [],
      now,
    })
    expect(prep.selected.map((s) => s.id)).toEqual(['e1'])
    expect(prep.selected[0]).toMatchObject({ date: '2026-12-16', text: 'Deadline panic at work' })
    const none = buildSessionPrep({
      echoes,
      intentions: [],
      weeks: 2,
      selectedIds: [],
      questions: [],
      now,
    })
    expect(JSON.stringify(none)).not.toContain('Deadline panic')
  })

  it('reports intention progress and tidies the questions', () => {
    let intentions: Intention[] = addIntention(
      [],
      'Walk daily',
      new Date(2026, 11, 7, 12),
      'self',
    ).list
    for (let i = 0; i < 4; i++)
      intentions = checkIn(intentions, intentions[0].id, new Date(2026, 11, 7 + i, 12))
    intentions = addIntention(intentions, 'Read', new Date(2026, 11, 15, 12), 'coach').list
    const prep = buildSessionPrep({
      echoes,
      intentions,
      weeks: 4,
      selectedIds: [],
      questions: [
        '  Why do deadlines hit so hard? ',
        '',
        'x'.repeat(400),
        ...Array.from({ length: 10 }, (_, i) => `q${i}`),
      ],
      now,
    })
    expect(prep.intentions).toMatchObject({ total: 2, kept: 1 })
    expect(prep.questions[0]).toBe('Why do deadlines hit so hard?')
    expect(prep.questions.every((q) => q.length > 0 && q.length <= 280)).toBe(true)
    expect(prep.questions.length).toBeLessThanOrEqual(8)
  })

  it('waits for enough entries before naming patterns', () => {
    const prep = buildSessionPrep({
      echoes,
      intentions: [],
      weeks: 8,
      selectedIds: [],
      questions: [],
      now,
    })
    expect(prep.triggers.ready).toBe(false)
  })
})
