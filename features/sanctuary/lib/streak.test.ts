import { describe, expect, it } from 'vitest'
import { buildMoodCalendar, computeStreak } from './streak'

const today = new Date(2026, 11, 16, 20, 0) // local Wed 16 Dec 2026, 20:00
const at = (daysAgo: number, hour = 9) => new Date(2026, 11, 16 - daysAgo, hour).toISOString()

describe('ritual streak', () => {
  it('is empty without entries', () => {
    expect(computeStreak([], { today })).toMatchObject({ current: 0, longest: 0, todayDone: false })
  })

  it('counts today and consecutive past days, ignoring duplicates on a day', () => {
    const s = computeStreak([at(0), at(0, 22), at(1), at(2), at(5)], { today })
    expect(s).toMatchObject({ current: 3, longest: 3, todayDone: true, activeDays: 4 })
  })

  it('stays alive through yesterday while today is still open', () => {
    expect(computeStreak([at(1), at(2)], { today }).current).toBe(2)
    expect(computeStreak([at(2), at(3)], { today }).current).toBe(0)
  })

  it('uses grace days to bridge gaps without counting them', () => {
    const entries = [at(0), at(2), at(3), at(5)]
    expect(computeStreak(entries, { today }).current).toBe(1)
    expect(computeStreak(entries, { today, graceTokens: 1 })).toMatchObject({
      current: 3,
      graceUsed: 1,
    })
    expect(computeStreak(entries, { today, graceTokens: 2 })).toMatchObject({
      current: 4,
      graceUsed: 2,
    })
  })

  it('does not spend grace on a gap that leads nowhere', () => {
    expect(computeStreak([at(0), at(1)], { today, graceTokens: 2 })).toMatchObject({
      current: 2,
      graceUsed: 0,
    })
    expect(computeStreak([at(0), at(4)], { today, graceTokens: 2 })).toMatchObject({
      current: 1,
      graceUsed: 0,
    })
  })

  it('tracks the longest historical run', () => {
    expect(computeStreak([at(10), at(11), at(12), at(13), at(0)], { today }).longest).toBe(4)
  })
})

describe('mood calendar', () => {
  it('lays out Sunday-first weeks ending this week, tinted by the latest echo per day', () => {
    const grid = buildMoodCalendar(
      [
        { createdAt: at(0, 8), semanticColor: '#111111' },
        { createdAt: at(0, 21), semanticColor: '#222222' },
        { createdAt: at(3), semanticColor: '#333333' },
      ],
      { weeks: 4, today },
    )
    expect(grid).toHaveLength(5)
    expect(grid.every((col) => col.length === 7 && col[0].date.getDay() === 0)).toBe(true)
    const cells = grid.flat()
    const todayCell = cells.find((c) => c.key === '2026-12-16')!
    expect(todayCell).toMatchObject({ color: '#222222', count: 2, isFuture: false })
    expect(cells.find((c) => c.key === '2026-12-17')?.isFuture).toBe(true)
    expect(cells.filter((c) => c.color).length).toBe(2)
  })
})
