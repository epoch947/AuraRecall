export interface AuraTheme {
  id: string
  name: string
  mood: string
  plus: boolean
  /** Space-separated RGB channels, consumed as `rgb(var(--c-*) / <alpha>)`. */
  colors: { oatmeal: string; sage: string; linen: string; charcoal: string }
}

export const THEMES: AuraTheme[] = [
  {
    id: 'washi',
    name: 'Washi',
    mood: 'Rice paper and sage',
    plus: false,
    colors: {
      oatmeal: '245 240 232',
      sage: '185 185 157',
      linen: '230 228 224',
      charcoal: '51 51 51',
    },
  },
  {
    id: 'sakura',
    name: 'Sakura Dusk',
    mood: 'Blossom at evening',
    plus: true,
    colors: {
      oatmeal: '248 238 236',
      sage: '196 160 164',
      linen: '238 226 226',
      charcoal: '62 46 52',
    },
  },
  {
    id: 'matcha',
    name: 'Matcha',
    mood: 'Whisked green tea',
    plus: true,
    colors: {
      oatmeal: '240 242 230',
      sage: '148 168 120',
      linen: '226 230 214',
      charcoal: '44 54 40',
    },
  },
  {
    id: 'hinoki',
    name: 'Hinoki',
    mood: 'Cedar and warm light',
    plus: true,
    colors: {
      oatmeal: '246 236 220',
      sage: '196 160 112',
      linen: '236 224 204',
      charcoal: '64 48 34',
    },
  },
  {
    id: 'kumo',
    name: 'Kumo',
    mood: 'Cloud and slate',
    plus: true,
    colors: {
      oatmeal: '236 240 244',
      sage: '140 160 178',
      linen: '222 228 234',
      charcoal: '40 48 58',
    },
  },
]

export function resolveTheme(id: string | null | undefined, plusUnlocked: boolean): AuraTheme {
  const theme = THEMES.find((t) => t.id === id) ?? THEMES[0]
  return theme.plus && !plusUnlocked ? THEMES[0] : theme
}
