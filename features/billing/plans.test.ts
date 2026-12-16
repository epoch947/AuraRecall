import { describe, expect, it } from 'vitest'
import {
  canUse,
  FEATURES,
  limitOf,
  METERED_FEATURES,
  PLAN_CATALOG,
  periodKey,
  periodResetsAt,
} from './plans'

describe('plan catalog', () => {
  it('defines every feature for every plan', () => {
    for (const plan of Object.values(PLAN_CATALOG)) {
      expect(Object.keys(plan).sort()).toEqual([...FEATURES].sort())
    }
  })

  it('never gives Aura+ less than Free', () => {
    for (const feature of FEATURES) {
      expect(limitOf('PLUS', feature)).toBeGreaterThanOrEqual(limitOf('FREE', feature))
    }
  })

  it('keeps journaling itself free and lets free users taste metered AI features', () => {
    expect(canUse('FREE', 'reflection')).toBe(true)
    expect(canUse('FREE', 'visualEcho')).toBe(true)
    expect(canUse('FREE', 'askArchive')).toBe(true)
    expect(canUse('FREE', 'forecast')).toBe(false)
    expect(METERED_FEATURES).toContain('voice')
  })
})

describe('usage periods', () => {
  const wednesday = new Date('2026-12-16T15:30:00Z')

  it('buckets by UTC day, ISO week, month, and lifetime', () => {
    expect(periodKey('day', wednesday)).toBe('D2026-12-16')
    expect(periodKey('week', wednesday)).toBe('W2026-51')
    expect(periodKey('month', wednesday)).toBe('M2026-12')
    expect(periodKey('lifetime', wednesday)).toBe('L')
  })

  it('assigns ISO weeks across year boundaries', () => {
    expect(periodKey('week', new Date('2027-01-01T00:00:00Z'))).toBe('W2026-53')
    expect(periodKey('week', new Date('2027-01-04T00:00:00Z'))).toBe('W2027-01')
  })

  it('resets at the start of the next bucket', () => {
    expect(periodResetsAt('day', wednesday)?.toISOString()).toBe('2026-12-17T00:00:00.000Z')
    expect(periodResetsAt('week', wednesday)?.toISOString()).toBe('2026-12-21T00:00:00.000Z')
    expect(periodResetsAt('month', wednesday)?.toISOString()).toBe('2027-01-01T00:00:00.000Z')
    expect(periodResetsAt('lifetime', wednesday)).toBeNull()
    const sunday = new Date('2026-12-20T23:59:00Z')
    expect(periodResetsAt('week', sunday)?.toISOString()).toBe('2026-12-21T00:00:00.000Z')
  })
})
