import { tokenize } from './text'

interface Searchable {
  createdAt: string
  originalText: string
  insight?: string
}

/** BM25 over the local archive. Falls back to the most recent entries when nothing matches. */
export function searchEntries<T extends Searchable>(entries: T[], query: string, k = 6): T[] {
  const queryTerms = [...new Set(tokenize(query))]
  const docs = entries.map((entry) => tokenize(`${entry.originalText} ${entry.insight ?? ''}`))
  const avgLength = docs.reduce((sum, d) => sum + d.length, 0) / Math.max(docs.length, 1) || 1
  const k1 = 1.4
  const b = 0.75

  const documentFrequency = new Map<string, number>()
  for (const doc of docs)
    for (const term of new Set(doc))
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1)

  const scored = entries.map((entry, i) => {
    const doc = docs[i]
    let score = 0
    for (const term of queryTerms) {
      const tf = doc.filter((t) => t === term).length
      if (!tf) continue
      const df = documentFrequency.get(term) ?? 0
      const idf = Math.log(1 + (entries.length - df + 0.5) / (df + 0.5))
      score += idf * ((tf * (k1 + 1)) / (tf + k1 * (1 - b + (b * doc.length) / avgLength)))
    }
    return { entry, score }
  })

  const matches = scored.filter((s) => s.score > 0).sort((a, b2) => b2.score - a.score)
  if (matches.length > 0) return matches.slice(0, k).map((s) => s.entry)
  return [...entries].sort((a, b2) => b2.createdAt.localeCompare(a.createdAt)).slice(0, k)
}
