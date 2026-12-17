// No `server-only` here: the ingestion script imports this outside Next.js.
import crypto from 'node:crypto'
import type { LibraryEntry } from '@/features/sanctuary/library/catalog'

export interface LibraryChunk {
  id: string
  slug: string
  title: string
  heading: string
  position: number
  content: string
  sourceName: string
  contentHash: string
}

const hash = (text: string) => crypto.createHash('sha256').update(text).digest('hex')

/**
 * One chunk per section. Each starts with the technique's title so it reads
 * (and embeds) on its own, and keeps the source for citation.
 */
export function chunkEntry(entry: LibraryEntry): LibraryChunk[] {
  const sections = [
    { heading: 'Overview', body: `${entry.summary} When to use it: ${entry.whenToUse}` },
    { heading: 'Steps', body: entry.steps.map((s, i) => `${i + 1}. ${s}`).join(' ') },
    // People search in their own words, not in a technique's vocabulary. Only their
    // words: a template phrase ("if you feel…") would sit in every chunk and match
    // every question, quietly deciding close calls.
    { heading: 'In your words', body: `${entry.soundsLike.join('. ')}.` },
  ]
  return sections.map((section, position) => {
    const content = `${entry.title}. ${section.heading}: ${section.body}`
    return {
      id: `${entry.slug}#${position}`,
      slug: entry.slug,
      title: entry.title,
      heading: section.heading,
      position,
      content,
      sourceName: entry.source.name,
      contentHash: hash(`${content}|${entry.source.name}`),
    }
  })
}
