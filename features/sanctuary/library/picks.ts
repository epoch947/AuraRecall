import { moodFamily, type MoodFamily } from '@/features/sanctuary/lib/color'
import { detectCrisisLanguage } from '@/features/sanctuary/lib/safety'
import { LIBRARY, TAG_LABELS, type LibraryEntry, type LibraryTag } from './catalog'

interface MoodEntry {
  createdAt: string
  semanticColor: string
  originalText: string
}

/** Which kinds of technique tend to help after each mood family. */
const TAGS_FOR: Record<MoodFamily, LibraryTag[]> = {
  heavy: ['energy', 'self-kindness', 'connection'],
  melancholy: ['self-kindness', 'connection', 'energy'],
  restless: ['calm', 'grounding', 'worry'],
  warm: ['focus', 'energy'],
  calm: ['focus', 'thoughts'],
}

const SLEEP_WORDS = /\b(sleep|slept|insomnia|awake|tired|exhausted)\b|失眠|睡/i
const WINDOW_DAYS = 14

/**
 * Three techniques chosen from the last two weeks of moods: the dominant mood
 * decides the kinds, and sleep is added when sleep keeps coming up. The crisis
 * entry is never a routine pick; it is always one tap away in the library.
 */
export function picksFor(entries: MoodEntry[], now = new Date()): LibraryEntry[] {
  const since = now.getTime() - WINDOW_DAYS * 86_400_000
  const recent = entries.filter((e) => new Date(e.createdAt).getTime() >= since)
  const counts = new Map<MoodFamily, number>()
  for (const e of recent)
    counts.set(moodFamily(e.semanticColor), (counts.get(moodFamily(e.semanticColor)) ?? 0) + 1)
  const dominant = [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'calm'

  const wanted: LibraryTag[] = [...TAGS_FOR[dominant]]
  if (recent.some((e) => SLEEP_WORDS.test(e.originalText))) wanted.unshift('sleep')

  const routine = LIBRARY.filter((e) => !e.tags.includes('support'))
  const picks: LibraryEntry[] = []
  for (const tag of wanted) {
    const next = routine.find((e) => e.tags.includes(tag) && !picks.includes(e))
    if (next) picks.push(next)
    if (picks.length === 3) break
  }
  for (const e of routine) if (picks.length < 3 && !picks.includes(e)) picks.push(e)
  return picks
}

/** Instant, offline filter over titles, summaries and tags (the server adds semantic search). */
export function localLibrarySearch(query: string): LibraryEntry[] {
  const words = query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
  if (!words.length) return LIBRARY
  const scored = LIBRARY.map((entry) => {
    const title = entry.title.toLowerCase()
    const body =
      `${entry.summary} ${entry.whenToUse} ${entry.tags.map((t) => TAG_LABELS[t]).join(' ')}`.toLowerCase()
    const score = words.reduce(
      (s, w) => s + (title.includes(w) ? 3 : 0) + (body.includes(w) ? 1 : 0),
      0,
    )
    return { entry, score }
  })
  return scored
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((s) => s.entry)
}

/** The entry that sends people to a person, not a technique. */
export const CRISIS_SLUG = 'when-it-feels-too-much'

/**
 * A search written in crisis language is answered with human help, not ranked:
 * only the crisis entry, decided on the device, so the words need not be sent anywhere.
 * Null for every other search.
 */
export function crisisSearch(query: string): LibraryEntry[] | null {
  if (!detectCrisisLanguage(query)) return null
  return LIBRARY.filter((e) => e.slug === CRISIS_SLUG)
}
