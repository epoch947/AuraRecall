// No `server-only` here: the ingestion script imports this outside Next.js.
import { toVectorLiteral, type Embedder } from '@/server/ai/embeddings'
import type { LibraryChunk } from '@/server/library/chunk'

/** Anything that runs a parameterised query: the pool, a client, or the test database. */
export interface Queryable {
  query(text: string, params?: unknown[]): Promise<{ rows: unknown[] }>
}

export interface IngestResult {
  inserted: number
  updated: number
  unchanged: number
}

/** Upserts chunks, embedding only those that are new or whose content changed. */
export async function ingestChunks(
  db: Queryable,
  chunks: LibraryChunk[],
  embed: Embedder,
): Promise<IngestResult> {
  const { rows } = (await db.query(
    'SELECT id, content_hash FROM aura_library_chunks WHERE id = ANY($1)',
    [chunks.map((c) => c.id)],
  )) as { rows: { id: string; content_hash: string }[] }
  const known = new Map(rows.map((r) => [r.id, r.content_hash]))
  const pending = chunks.filter((c) => known.get(c.id) !== c.contentHash)
  const result: IngestResult = {
    inserted: 0,
    updated: 0,
    unchanged: chunks.length - pending.length,
  }
  const vectors = pending.length ? await embed(pending.map((c) => c.content)) : []
  for (const [i, c] of pending.entries()) {
    await db.query(
      `INSERT INTO aura_library_chunks (id, slug, title, heading, position, content, source_name, content_hash, embedding)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::vector)
       ON CONFLICT (id) DO UPDATE SET slug = EXCLUDED.slug, title = EXCLUDED.title, heading = EXCLUDED.heading,
         position = EXCLUDED.position, content = EXCLUDED.content, source_name = EXCLUDED.source_name,
         content_hash = EXCLUDED.content_hash, embedding = EXCLUDED.embedding, updated_at = now()`,
      [
        c.id,
        c.slug,
        c.title,
        c.heading,
        c.position,
        c.content,
        c.sourceName,
        c.contentHash,
        toVectorLiteral(vectors[i]),
      ],
    )
    if (known.has(c.id)) result.updated++
    else result.inserted++
  }
  return result
}

export interface SearchHit {
  id: string
  slug: string
  title: string
  heading: string
  content: string
  sourceName: string
  score: number
}

/**
 * Natural questions ("how do I calm down at night") should match documents that share
 * any of their words, ranked by how many and where (title words weigh more).
 * websearch_to_tsquery ANDs terms, so join them with OR first.
 */
export const orQuery = (text: string) =>
  (
    text
      // Drop contraction suffixes first: "I'm" would otherwise leave "m", which matches
      // every first-person chunk and quietly decides close calls.
      .replace(/['’](m|s|t|d|ll|ve|re)\b/giu, '')
      .match(/[\p{L}\p{N}]+/gu) ?? []
  )
    .slice(0, 16)
    .join(' or ')

/** Reciprocal-rank-fusion constant; 60 is the value from the original RRF paper. */
const RRF_K = 60

/** A word found in more than this share of chunks tells us nothing about which one fits. */
export const COMMON_SHARE = 0.25

/**
 * The question's words worth matching on, as stemmed lexemes. Postgres full-text has
 * no IDF, so a word in most chunks ("feel" in emotional writing) would count as much as
 * a telling one ("talk", "standard"); this drops words above COMMON_SHARE, measured on
 * the library itself so it adapts as content grows. The vector half still sees everything.
 */
export async function keywordTerms(db: Queryable, text: string): Promise<string[]> {
  const words = orQuery(text)
  if (!words) return []
  const { rows } = (await db.query(
    `WITH terms AS (
       SELECT DISTINCT lexeme FROM unnest(to_tsvector('english', $1))
     ), stats AS (
       SELECT word, ndoc FROM ts_stat('SELECT tsv FROM aura_library_chunks')
     ), total AS (
       SELECT count(*)::float8 AS n FROM aura_library_chunks
     )
     SELECT t.lexeme FROM terms t LEFT JOIN stats s ON s.word = t.lexeme, total
     WHERE COALESCE(s.ndoc, 0) <= total.n * $2
     ORDER BY t.lexeme`,
    [words, COMMON_SHARE],
  )) as { rows: { lexeme: string }[] }
  return rows.map((r) => r.lexeme)
}

/** "alon | talk" for to_tsquery('simple', …): lexemes are already stemmed, so no config re-stems them. */
const anyOf = (lexemes: string[]) => lexemes.map((l) => `'${l.replace(/'/g, "''")}'`).join(' | ')

/**
 * Hybrid retrieval: rank by cosine distance and by full-text relevance
 * separately (ties broken by id, so the result never depends on storage order),
 * then fuse with reciprocal rank fusion. Exact terms ("panic")
 * win through full-text; paraphrases ("lying awake") through vectors.
 */
export async function hybridSearch(
  db: Queryable,
  embedding: number[],
  text: string,
  limit = 5,
): Promise<SearchHit[]> {
  const terms = await keywordTerms(db, text)
  const { rows } = (await db.query(
    `WITH semantic AS (
       SELECT id, row_number() OVER (ORDER BY embedding <=> $1::vector, id) AS rank
       FROM aura_library_chunks ORDER BY embedding <=> $1::vector, id LIMIT $3 * 4
     ), fulltext AS (
       SELECT c.id, row_number() OVER (ORDER BY ts_rank_cd(c.tsv, q) DESC, c.id) AS rank
       FROM aura_library_chunks c, to_tsquery('simple', NULLIF($2, '')) q
       WHERE c.tsv @@ q ORDER BY ts_rank_cd(c.tsv, q) DESC, c.id LIMIT $3 * 4
     )
     SELECT c.id, c.slug, c.title, c.heading, c.content, c.source_name,
       (COALESCE(1.0 / (${RRF_K} + s.rank), 0) + COALESCE(1.0 / (${RRF_K} + f.rank), 0))::float8 AS score
     FROM semantic s FULL OUTER JOIN fulltext f ON s.id = f.id
     JOIN aura_library_chunks c ON c.id = COALESCE(s.id, f.id)
     ORDER BY score DESC, c.id LIMIT $3`,
    [toVectorLiteral(embedding), anyOf(terms), limit],
  )) as {
    rows: {
      id: string
      slug: string
      title: string
      heading: string
      content: string
      source_name: string
      score: number
    }[]
  }
  return rows.map((r) => ({
    id: r.id,
    slug: r.slug,
    title: r.title,
    heading: r.heading,
    content: r.content,
    sourceName: r.source_name,
    score: Number(r.score),
  }))
}

/**
 * What people see: one result per technique, its best-scoring chunk first.
 * Over-fetches chunks so several chunks of one technique cannot crowd out others.
 */
export async function rankTechniques(
  db: Queryable,
  embedding: number[],
  text: string,
  limit = 5,
): Promise<SearchHit[]> {
  const best = new Map<string, SearchHit>()
  for (const hit of await hybridSearch(db, embedding, text, limit * 3)) {
    if (!best.has(hit.slug)) best.set(hit.slug, hit)
  }
  return [...best.values()].slice(0, limit)
}
