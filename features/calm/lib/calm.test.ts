import { describe, expect, it } from 'vitest'
import {
  auraPalette,
  driftParticles,
  fireflyLayout,
  hashString,
  MAX_RELEASE_CHARS,
  seededRandom,
  skyAt,
} from './aura'
import { BREATH_PATTERNS, breathAt, cycleMs } from './breath'

const pattern = (id: string) => BREATH_PATTERNS.find((p) => p.id === id)!

describe('breathing', () => {
  it('fills on the inhale and empties on the exhale', () => {
    const resonance = pattern('resonance')
    expect(breathAt(0, resonance)).toMatchObject({ phase: 'inhale', fill: 0, cycle: 0 })
    expect(breathAt(2000, resonance).fill).toBeCloseTo(0.5)
    expect(breathAt(3999, resonance).fill).toBeGreaterThan(0.99)
    expect(breathAt(4000, resonance)).toMatchObject({ phase: 'exhale', fill: 1 })
    expect(breathAt(7000, resonance).fill).toBeCloseTo(0.5)
  })

  it('holds full after an inhale and empty after an exhale', () => {
    const box = pattern('box')
    expect(breathAt(6000, box)).toMatchObject({ phase: 'hold', fill: 1 })
    expect(breathAt(14000, box)).toMatchObject({ phase: 'rest', fill: 0 })
  })

  it('counts whole cycles and loops', () => {
    const calm = pattern('478')
    expect(cycleMs(calm)).toBe(19000)
    expect(breathAt(19000 * 3 + 100, calm)).toMatchObject({ phase: 'inhale', cycle: 3 })
    expect(breathAt(-50, calm).cycle).toBe(0)
  })

  it('always exhales at least as long as it inhales', () => {
    for (const p of BREATH_PATTERNS) {
      const ms = (phase: string) => p.steps.find((s) => s.phase === phase)!.ms
      expect(ms('exhale')).toBeGreaterThanOrEqual(ms('inhale'))
    }
  })
})

describe('aura palette', () => {
  it('follows the hour of the day', () => {
    expect(skyAt(3).name).toBe('night')
    expect(skyAt(7).name).toBe('dawn')
    expect(skyAt(13).name).toBe('day')
    expect(skyAt(19).name).toBe('dusk')
    expect(skyAt(23).name).toBe('night')
  })

  it('lifts heavy mood colours into light', () => {
    const glows = auraPalette(['hsl(258, 80%, 20%)', '#1e2a44', 'not a colour'], 13)
    expect(glows).toHaveLength(5)
    for (const glow of glows) {
      expect(glow.l).toBeGreaterThanOrEqual(70)
      expect(glow.s).toBeLessThanOrEqual(62)
    }
    expect(glows[0].h).toBe(258)
    expect(glows[4]).toEqual(skyAt(13).tint)
  })

  it('falls back to a gentle default when there is no history', () => {
    expect(auraPalette([], 2)).toHaveLength(5)
  })
})

describe('fireflies', () => {
  const entries = Array.from({ length: 50 }, (_, i) => ({
    id: `echo-${i}`,
    semanticColor: `hsl(${i * 7}, 30%, 50%)`,
  }))

  it('is stable for the same entry and stays inside the jar', () => {
    const a = fireflyLayout(entries)
    expect(fireflyLayout(entries)).toEqual(a)
    expect(a).toHaveLength(40)
    for (const fly of a) {
      expect(fly.x).toBeGreaterThanOrEqual(8)
      expect(fly.x).toBeLessThanOrEqual(92)
      expect(fly.y).toBeGreaterThanOrEqual(14)
      expect(fly.y).toBeLessThanOrEqual(86)
    }
  })

  it('spreads different entries apart', () => {
    const [a, b] = fireflyLayout(entries.slice(0, 2))
    expect(a.x === b.x && a.y === b.y).toBe(false)
  })
})

describe('letting a worry drift', () => {
  it('keeps every letter, including Chinese and emoji, in order', () => {
    const text = '明天的 presentation 😮‍💨'
    const particles = driftParticles(text)
    expect(particles.map((p) => p.char).join('')).toBe(text)
    expect(particles.at(-1)!.char).toBe('😮‍💨')
  })

  it('normalises whitespace and caps length', () => {
    expect(driftParticles('  a \n\n b  ').map((p) => p.char)).toEqual(['a', ' ', 'b'])
    expect(driftParticles('x'.repeat(500))).toHaveLength(MAX_RELEASE_CHARS)
  })

  it('every particle rises and the release is deterministic', () => {
    const particles = driftParticles('let it go', 7)
    expect(particles.every((p) => p.y < 0)).toBe(true)
    expect(driftParticles('let it go', 7)).toEqual(particles)
  })

  it('seeded randomness is reproducible and in range', () => {
    const rand = seededRandom(hashString('aura'))
    const values = Array.from({ length: 100 }, rand)
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true)
    expect(seededRandom(hashString('aura'))()).toBe(values[0])
  })
})
