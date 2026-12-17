import { describe, expect, it } from 'vitest'
import {
  addIntention,
  checkIn,
  isoWeekKey,
  MAX_PER_WEEK,
  uncheck,
  weekSummary,
  type Intention,
} from './intentions'

/** Local-time dates, the way the journal itself keys days. */
const d = (y: number, m: number, day: number, h = 12) => new Date(y, m - 1, day, h)

describe('ISO weeks', () => {
  it('start on Monday and handle the year boundary', () => {
    expect(isoWeekKey(d(2026, 12, 17))).toBe('2026-W51')
    expect(isoWeekKey(d(2026, 12, 20))).toBe('2026-W51') // Sunday closes the week
    expect(isoWeekKey(d(2026, 12, 21))).toBe('2026-W52') // Monday opens the next
    expect(isoWeekKey(d(2027, 1, 1))).toBe('2026-W53')
    expect(isoWeekKey(d(2027, 1, 4))).toBe('2027-W01')
  })
})

describe('adding intentions', () => {
  const now = d(2026, 12, 17)
  it(`allows up to ${MAX_PER_WEEK} distinct intentions a week`, () => {
    let list: Intention[] = []
    for (const text of ['Walk after lunch', 'Call Mum', 'Phone away by 10pm']) {
      const result = addIntention(list, text, now, 'self')
      expect(result.error).toBeNull()
      list = result.list
    }
    expect(addIntention(list, 'One more', now, 'self').error).toMatch(/three/i)
    expect(addIntention(list.slice(0, 1), '  walk after LUNCH ', now, 'coach').error).toMatch(
      /already/i,
    )
    expect(addIntention([], 'ok', now, 'self').error).toMatch(/short/i)
    // A new week starts fresh.
    expect(addIntention(list, 'Fresh start', d(2026, 12, 22), 'self').error).toBeNull()
  })
})

describe('checking in', () => {
  const now = d(2026, 12, 17)
  const base = addIntention([], 'Walk after lunch', d(2026, 12, 14), 'self').list

  it('is idempotent per day and can be undone', () => {
    const once = checkIn(base, base[0].id, now)
    expect(checkIn(once, base[0].id, now)).toEqual(once)
    expect(once[0].checkIns).toEqual(['2026-12-17'])
    expect(uncheck(once, base[0].id, now)[0].checkIns).toEqual([])
  })

  it('only counts days inside the intention week, never the future', () => {
    expect(checkIn(base, base[0].id, d(2026, 12, 22))).toEqual(base)
    expect(checkIn(base, base[0].id, d(2026, 12, 13))).toEqual(base)
  })
})

describe('weekly summary', () => {
  it('measures completion against days elapsed and keeps a streak of kept weeks', () => {
    let list: Intention[] = []
    // Two past weeks kept (4+ check-ins), then the current week in progress.
    for (const start of [d(2026, 11, 30), d(2026, 12, 7)]) {
      list = addIntention(list, `Walk ${start.getDate()}`, start, 'self').list
      const id = list.at(-1)!.id
      for (let i = 0; i < 4; i++)
        list = checkIn(
          list,
          id,
          new Date(start.getFullYear(), start.getMonth(), start.getDate() + i, 12),
        )
    }
    list = addIntention(list, 'Read before bed', d(2026, 12, 14), 'coach').list
    const id = list.at(-1)!.id
    list = checkIn(list, id, d(2026, 12, 15))
    list = checkIn(list, id, d(2026, 12, 16))

    const summary = weekSummary(list, d(2026, 12, 17))
    expect(summary.week).toBe('2026-W51')
    expect(summary.items).toHaveLength(1)
    // Monday to Thursday elapsed: 2 of 4 days.
    expect(summary.items[0]).toMatchObject({
      checked: 2,
      completion: 0.5,
      doneToday: false,
      source: 'coach',
    })
    expect(summary.keptStreak).toBe(2)
  })

  it('breaks the streak after a week without a kept intention', () => {
    let list = addIntention([], 'Walk', d(2026, 11, 30), 'self').list
    for (let i = 0; i < 4; i++) list = checkIn(list, list[0].id, d(2026, 11, 30 + i))
    // Nothing in the week of Dec 7.
    expect(weekSummary(list, d(2026, 12, 17)).keptStreak).toBe(0)
  })
})
