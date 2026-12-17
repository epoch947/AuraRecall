// No `server-only` here: the ingestion script imports this outside Next.js.
import crypto from 'node:crypto'

export const EMBEDDING_DIMENSIONS = 1536
export type Embedder = (texts: string[]) => Promise<number[][]>

const STOP = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'of',
  'to',
  'in',
  'on',
  'at',
  'is',
  'it',
  'for',
  'with',
  'my',
  'i',
  'you',
  'your',
  'me',
  'be',
  'this',
  'that',
])

/** Light stemming so "sleeping", "sleeps" and "sleep" share a feature. */
const stem = (w: string) => w.replace(/(ing|ed|es|s)$/, '').slice(0, 12) || w

/**
 * Deterministic feature-hashing embedding (signed bag of words and stems), L2
 * normalised. Used in tests and mock mode so search works without a paid API;
 * it captures shared vocabulary, not meaning.
 */
export function hashEmbedding(text: string): number[] {
  const v = new Array<number>(EMBEDDING_DIMENSIONS).fill(0)
  const words = (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => !STOP.has(w))
  for (const word of words) {
    for (const feature of new Set([word, stem(word)])) {
      const digest = crypto.createHash('sha1').update(feature).digest()
      const index = digest.readUInt32BE(0) % EMBEDDING_DIMENSIONS
      v[index] += digest[4] & 1 ? 1 : -1
    }
  }
  const norm = Math.hypot(...v) || 1
  return v.map((x) => x / norm)
}

export const hashEmbedder: Embedder = async (texts) => texts.map(hashEmbedding)

/** OpenAI text-embedding-3-small over plain fetch (usable from scripts and routes). */
export function openAIEmbedder(apiKey: string): Embedder {
  return async (texts) => {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'text-embedding-3-small', input: texts }),
    })
    const json = (await response.json()) as {
      data?: { embedding: number[]; index: number }[]
      error?: { message?: string }
    }
    if (!response.ok || !json.data)
      throw new Error(`Embedding failed: ${json.error?.message ?? response.status}`)
    return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding)
  }
}

/** Real embeddings when a key is configured and mocks are off; the deterministic embedder otherwise. */
export function resolveEmbedder(env: Record<string, string | undefined> = process.env): Embedder {
  if (env.USE_MOCK_API === 'true' || !env.OPENAI_API_KEY) return hashEmbedder
  return openAIEmbedder(env.OPENAI_API_KEY)
}

export const toVectorLiteral = (v: number[]) => `[${v.map((x) => Number(x.toFixed(7))).join(',')}]`
