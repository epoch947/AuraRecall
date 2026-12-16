export interface HSL {
  h: number
  s: number
  l: number
}

/** Parses the two color formats the journal stores: `hsl(h, s%, l%)` and `#rrggbb`. */
export function parseColor(color: string): HSL | null {
  const hsl = color.match(/hsl\(\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)%,\s*(\d+(?:\.\d+)?)%\s*\)/i)
  if (hsl) return { h: +hsl[1], s: +hsl[2], l: +hsl[3] }

  const hex = color.match(/^#([0-9a-f]{6})$/i)
  if (!hex) return null
  const n = parseInt(hex[1], 16)
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h =
    max === r
      ? ((g - b) / d + (g < b ? 6 : 0)) * 60
      : max === g
        ? ((b - r) / d + 2) * 60
        : ((r - g) / d + 4) * 60
  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) }
}

export const MOOD_FAMILIES = ['calm', 'warm', 'restless', 'melancholy', 'heavy'] as const
export type MoodFamily = (typeof MOOD_FAMILIES)[number]

export const FAMILY_META: Record<MoodFamily, { label: string; swatch: string }> = {
  calm: { label: 'Calm', swatch: 'hsl(185, 20%, 70%)' },
  warm: { label: 'Warm', swatch: 'hsl(30, 40%, 72%)' },
  restless: { label: 'Restless', swatch: 'hsl(48, 46%, 64%)' },
  melancholy: { label: 'Melancholy', swatch: 'hsl(220, 25%, 60%)' },
  heavy: { label: 'Heavy', swatch: 'hsl(258, 18%, 48%)' },
}

export function moodFamily(color: string): MoodFamily {
  const c = parseColor(color)
  if (!c) return 'calm'
  if (c.l < 56) return 'heavy'
  if (c.s < 12) return c.l < 64 ? 'melancholy' : 'calm'
  if (c.h >= 200 && c.h < 290) return 'melancholy'
  if (c.h >= 40 && c.h < 62 && c.s >= 42) return 'restless'
  if (c.h < 62 || c.h >= 290) return 'warm'
  return 'calm'
}
