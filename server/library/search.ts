import 'server-only'

import { resolveEmbedder, type Embedder } from '@/server/ai/embeddings'
import { getPool } from '@/server/db/pool'
import { hybridSearch } from '@/server/library/store'

export interface LibraryResult {
  slug: string
  title: string
  heading: string
  excerpt: string
  source: string
  score: number
}

const excerpt = (text: string, max = 240) =>
  text.length > max ? `${text.slice(0, max - 1)}…` : text

/** Hybrid search over the Coping Library, one result per technique. */
export async function searchLibrary(
  query: string,
  limit = 5,
  embed: Embedder = resolveEmbedder(),
): Promise<LibraryResult[]> {
  const [embedding] = await embed([query])
  const hits = await hybridSearch(getPool(), embedding, query, limit * 3)
  const best = new Map<string, LibraryResult>()
  for (const hit of hits) {
    if (best.has(hit.slug)) continue
    best.set(hit.slug, {
      slug: hit.slug,
      title: hit.title,
      heading: hit.heading,
      excerpt: excerpt(hit.content),
      source: hit.sourceName,
      score: hit.score,
    })
  }
  return [...best.values()].slice(0, limit)
}
