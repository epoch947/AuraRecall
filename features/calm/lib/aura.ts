import { parseColor, type HSL } from '@/features/sanctuary/lib/color'

/** FNV-1a string hash, used to give every entry a stable place and rhythm. */
export function hashString(value: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

/** Small seeded PRNG (mulberry32), returning floats in [0, 1). */
export function seededRandom(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export type SkyName = 'night' | 'dawn' | 'day' | 'dusk'

const SKIES: { until: number; name: SkyName; tint: HSL; energy: number }[] = [
  { until: 5, name: 'night', tint: { h: 228, s: 32, l: 74 }, energy: 0.55 },
  { until: 9, name: 'dawn', tint: { h: 24, s: 62, l: 80 }, energy: 0.85 },
  { until: 17, name: 'day', tint: { h: 46, s: 48, l: 82 }, energy: 1 },
  { until: 21, name: 'dusk', tint: { h: 335, s: 36, l: 78 }, energy: 0.8 },
  { until: 24, name: 'night', tint: { h: 228, s: 32, l: 74 }, energy: 0.55 },
]

/** The light of the hour: tints the field and slows it down at night. */
export function skyAt(hour: number) {
  return SKIES.find((sky) => hour < sky.until) ?? SKIES[SKIES.length - 1]
}

const DEFAULT_GLOWS: HSL[] = [
  { h: 75, s: 22, l: 74 },
  { h: 32, s: 42, l: 80 },
  { h: 190, s: 24, l: 78 },
]

/**
 * Turns recent mood colours into soft, luminous glows. Every colour is lifted
 * into a light, gently saturated band, so even heavy days return as light.
 */
export function auraPalette(moodColors: string[], hour: number, size = 5): HSL[] {
  const moods = moodColors
    .map(parseColor)
    .filter((c): c is HSL => c !== null)
    .slice(0, size - 1)
    .map(({ h, s, l }) => ({ h, s: clamp(s, 22, 55), l: clamp(l + 18, 70, 84) }))
  const base = moods.length > 0 ? moods : DEFAULT_GLOWS
  const glows = Array.from({ length: size - 1 }, (_, i) => base[i % base.length])
  return [...glows, skyAt(hour).tint]
}

export const hsla = ({ h, s, l }: HSL, alpha: number) => `hsla(${h}, ${s}%, ${l}%, ${alpha})`

export interface Firefly {
  id: string
  x: number
  y: number
  size: number
  delay: number
  period: number
  color: string
}

/** Places each entry as a firefly: stable position and pulse, coloured by its mood. */
export function fireflyLayout(
  entries: { id: string; semanticColor: string }[],
  max = 40,
): Firefly[] {
  return entries.slice(0, max).map((entry) => {
    const rand = seededRandom(hashString(entry.id))
    const mood = parseColor(entry.semanticColor) ?? DEFAULT_GLOWS[0]
    return {
      id: entry.id,
      x: 8 + rand() * 84,
      y: 14 + rand() * 72,
      size: 5 + rand() * 5,
      delay: rand() * 4,
      period: 3 + rand() * 3,
      color: hsla({ h: mood.h, s: clamp(mood.s + 20, 45, 85), l: clamp(mood.l + 15, 62, 82) }, 1),
    }
  })
}

export interface DriftParticle {
  char: string
  x: number
  y: number
  rotate: number
  delay: number
}

export const MAX_RELEASE_CHARS = 160

/** Breaks a worry into letters that each drift away on their own path. */
export function driftParticles(text: string, seed = hashString(text)): DriftParticle[] {
  const rand = seededRandom(seed)
  const clean = text.replace(/\s+/g, ' ').trim()
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  const chars = Array.from(segmenter.segment(clean), (s) => s.segment).slice(0, MAX_RELEASE_CHARS)
  return chars.map((char, index) => ({
    char,
    x: (rand() - 0.5) * 120,
    y: -(140 + rand() * 180),
    rotate: (rand() - 0.5) * 90,
    delay: index * 0.02 + rand() * 0.25,
  }))
}
