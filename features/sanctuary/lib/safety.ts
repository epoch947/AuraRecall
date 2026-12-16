/**
 * Gentle detection of crisis language. It never blocks writing and never sends
 * anything anywhere; it only surfaces human help alongside the page.
 */
const PATTERNS = [
  /\b(kill|hurt|harm)\s+myself\b/i,
  /\bend(ing)? (it all|my (own )?life)\b/i,
  /\bsuicid(e|al)\b/i,
  /\b(want|wish)(ed)?\s+(to\s+)?(die|be dead|disappear forever)\b/i,
  /\bno (reason|point) (to|in) (live|living|going on)\b/i,
  /\bbetter off (dead|without me)\b/i,
  /\bself[-\s]?harm\b/i,
  /(想死|不想活|自杀|轻生|结束(自己的)?生命|活着没(有)?意义|割腕|伤害自己)/,
]

export function detectCrisisLanguage(text: string): boolean {
  return PATTERNS.some((pattern) => pattern.test(text))
}

export const SAFE_HARBOR_RESOURCES = [
  {
    region: 'Anywhere',
    name: 'Find A Helpline',
    contact: 'findahelpline.com',
    href: 'https://findahelpline.com',
  },
  {
    region: 'United States',
    name: '988 Suicide & Crisis Lifeline',
    contact: 'Call or text 988',
    href: 'tel:988',
  },
  {
    region: 'United Kingdom & Ireland',
    name: 'Samaritans',
    contact: '116 123',
    href: 'tel:116123',
  },
  { region: '中国大陆', name: '希望 24 热线', contact: '400-161-9995', href: 'tel:4001619995' },
] as const
