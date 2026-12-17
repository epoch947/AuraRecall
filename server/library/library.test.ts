import { createHash } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createTestDatabase, testUser } from '@/test/pglite'
import { database, mockPoolModule } from '@/test/mockPool'
import { LIBRARY, librarySlugs } from '@/features/sanctuary/library/catalog'
import { chunkEntry } from '@/server/library/chunk'
import { hashEmbedding, type Embedder } from '@/server/ai/embeddings'
import { hybridSearch, ingestChunks, rankTechniques } from '@/server/library/store'

vi.mock('@/server/db/pool', () => mockPoolModule())
const session: { user: ReturnType<typeof testUser> | null } = { user: null }
vi.mock('@/server/auth/currentUser', () => ({
  requireCurrentAppUser: async () => {
    const { AuthenticationRequiredError } = await import('@/server/auth/errors')
    if (!session.user) throw new AuthenticationRequiredError()
    return session.user
  },
}))

const searchRoute = await import('@/app/api/library/search/route')
const hashEmbedder: Embedder = async (texts) => texts.map((t) => hashEmbedding(t))

beforeAll(async () => {
  database.current = await createTestDatabase()
})
afterAll(() => database.current?.close())

describe('catalog', () => {
  it('holds about two dozen distinct, careful, sourced techniques', () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(20)
    expect(LIBRARY.length).toBeLessThanOrEqual(30)
    expect(new Set(librarySlugs()).size).toBe(LIBRARY.length)
    const trusted =
      /^https:\/\/(www\.)?(nhs\.uk|nimh\.nih\.gov|apa\.org|who\.int|mind\.org\.uk|cdc\.gov|sleepfoundation\.org|nami\.org|self-compassion\.org|psychiatry\.org)\/?$/
    for (const entry of LIBRARY) {
      expect(entry.steps.length, entry.slug).toBeGreaterThanOrEqual(2)
      expect(entry.source.name.length, entry.slug).toBeGreaterThan(2)
      expect(entry.source.url, entry.slug).toMatch(trusted)
      expect(`${entry.summary} ${entry.steps.join(' ')}`, entry.slug).not.toMatch(
        /diagnos|cure|you have (depression|anxiety)/i,
      )
    }
  })
})

describe('in your own words', () => {
  it('gives every technique a few distinct first-person phrasings people actually use', () => {
    const seen = new Set<string>()
    for (const entry of LIBRARY) {
      expect(entry.soundsLike.length, entry.slug).toBeGreaterThanOrEqual(3)
      expect(entry.soundsLike.length, entry.slug).toBeLessThanOrEqual(6)
      for (const phrase of entry.soundsLike) {
        expect(phrase, entry.slug).toMatch(
          /^(I|I'm|I've|I'd|My|Everything|Nothing|Every|There|It|Why)\b/,
        )
        expect(phrase.length, entry.slug).toBeLessThanOrEqual(90)
        expect(seen.has(phrase.toLowerCase()), phrase).toBe(false)
        seen.add(phrase.toLowerCase())
      }
    }
  })

  it("keeps the phrase chunk to the person's own words, with no template wording", () => {
    // A template like "This can help if you feel:" put "feel" in every phrase chunk,
    // so most questions matched all of them and close calls went to a title word.
    const words = (text: string) => new Set(text.toLowerCase().match(/[\p{L}']+/gu) ?? [])
    for (const entry of LIBRARY) {
      const chunk = chunkEntry(entry).find((c) => c.heading === 'In your words')!
      const allowed = words(`${entry.title} In your words ${entry.soundsLike.join(' ')}`)
      const extra = [...words(chunk.content)].filter((w) => !allowed.has(w))
      expect(extra, entry.slug).toEqual([])
    }
  })

  it('ranks self-compassion first for "never good enough", by matching the user\'s phrasing', async () => {
    const db = await createTestDatabase()
    try {
      await ingestChunks(db.executor, LIBRARY.flatMap(chunkEntry), hashEmbedder)
      const question = 'I feel like everything I do is never good enough'
      const [vector] = await hashEmbedder([question])
      const [top] = await rankTechniques(db.executor, vector, question, 3)
      expect(top.slug).toBe('self-compassion-break')
      expect(top.heading).toBe('In your words')
    } finally {
      await db.close()
    }
  })
})

describe('chunking', () => {
  it('splits an entry into titled sections that keep their source', () => {
    const entry = LIBRARY.find((e) => e.slug === 'box-breathing')!
    const chunks = chunkEntry(entry)
    expect(chunks.map((c) => c.heading)).toEqual(['Overview', 'Steps', 'In your words'])
    expect(chunks[2].content).toContain(entry.soundsLike[0])
    for (const chunk of chunks) {
      expect(chunk.slug).toBe('box-breathing')
      expect(chunk.content.startsWith('Box breathing')).toBe(true)
      expect(chunk.sourceName).toBe(entry.source.name)
      expect(chunk.id).toBe(`box-breathing#${chunk.position}`)
      expect(chunk.contentHash).toMatch(/^[0-9a-f]{64}$/)
    }
    expect(chunkEntry(entry)).toEqual(chunks)
  })
})

describe('deterministic embeddings', () => {
  it('are normalised 1536-d vectors where related text sits closer', () => {
    const a = hashEmbedding('trouble sleeping at night')
    const b = hashEmbedding('sleeping badly every night')
    const c = hashEmbedding('quarterly budget spreadsheet')
    const dot = (x: number[], y: number[]) => x.reduce((s, v, i) => s + v * y[i], 0)
    expect(a).toHaveLength(1536)
    expect(dot(a, a)).toBeCloseTo(1, 5)
    expect(hashEmbedding('trouble sleeping at night')).toEqual(a)
    expect(dot(a, b)).toBeGreaterThan(dot(a, c))
  })
})

describe('ingestion and hybrid search', () => {
  it('ingests the whole library once, then skips unchanged chunks', async () => {
    const chunks = LIBRARY.flatMap(chunkEntry)
    const first = await ingestChunks(database.current!.executor, chunks, hashEmbedder)
    expect(first).toEqual({ inserted: chunks.length, updated: 0, unchanged: 0 })
    const second = await ingestChunks(database.current!.executor, chunks, hashEmbedder)
    expect(second).toEqual({ inserted: 0, updated: 0, unchanged: chunks.length })
    const edited = chunks.map((c, i) =>
      i === 0 ? { ...c, content: `${c.content} (revised)`, contentHash: 'f'.repeat(64) } : c,
    )
    expect(await ingestChunks(database.current!.executor, edited, hashEmbedder)).toMatchObject({
      updated: 1,
      inserted: 0,
    })
  })

  it('finds exact terms through full-text and paraphrases through vectors', async () => {
    // A tiny "concept" embedder: words map onto shared meaning axes, as real embeddings do.
    const concepts: Record<string, number> = {
      insomnia: 0,
      sleep: 0,
      night: 0,
      awake: 0,
      rest: 0,
      panic: 1,
      heart: 1,
      racing: 1,
      overwhelm: 2,
      flooded: 2,
    }
    const conceptEmbedder: Embedder = async (texts) =>
      texts.map((text) => {
        const v = new Array(1536).fill(0)
        for (const word of text.toLowerCase().match(/[a-z]+/g) ?? [])
          if (word in concepts) v[concepts[word]] += 1
        v[1535] = 0.01
        const n = Math.hypot(...v)
        return v.map((x) => x / n)
      })
    const db = database.current!.executor
    await db.query('DELETE FROM aura_library_chunks')
    const doc = (slug: string, content: string) => ({
      id: `${slug}#0`,
      slug,
      title: slug,
      heading: 'Overview',
      position: 0,
      content,
      sourceName: 'Test',
      contentHash: createHash('sha256').update(slug).digest('hex'),
    })
    await ingestChunks(
      db,
      [
        doc('sleep', 'Insomnia: rest and night routines'),
        doc('panic', 'Panic: when the heart is racing'),
        doc('overwhelm', 'Overwhelm: when everything is flooded'),
      ],
      conceptEmbedder,
    )

    const [exact] = await hybridSearch(db, (await conceptEmbedder(['panic']))[0], 'panic', 3)
    expect(exact.slug).toBe('panic')
    // No shared words with any document: only the vector side can find it.
    const [paraphrase] = await hybridSearch(
      db,
      (await conceptEmbedder(['lying awake']))[0],
      'lying awake',
      3,
    )
    expect(paraphrase.slug).toBe('sleep')
  })
})

describe('GET /api/library/search', () => {
  const get = (q: string) =>
    searchRoute.GET(new Request(`http://test.local/api/library/search?q=${encodeURIComponent(q)}`))

  it('requires sign-in and a sensible query', async () => {
    session.user = null
    expect((await get('breathing')).status).toBe(401)
    session.user = testUser(await database.current!.createUser())
    expect((await get('  ')).status).toBe(400)
    expect((await get('x'.repeat(201))).status).toBe(400)
  })

  it('returns one result per technique with its title and source', async () => {
    await database.current!.executor.query('DELETE FROM aura_library_chunks')
    await ingestChunks(database.current!.executor, LIBRARY.flatMap(chunkEntry), hashEmbedder)
    session.user = testUser(await database.current!.createUser())
    const response = await get('box breathing to calm down')
    expect(response.status).toBe(200)
    const { results } = (await response.json()) as {
      results: { slug: string; title: string; source: string; excerpt: string }[]
    }
    expect(results[0].slug).toBe('box-breathing')
    expect(new Set(results.map((r) => r.slug)).size).toBe(results.length)
    expect(results[0].source.length).toBeGreaterThan(2)
    expect(results.length).toBeLessThanOrEqual(5)
  })

  it('says whether the search carried crisis language', async () => {
    session.user = testUser(await database.current!.createUser())
    const body = (await (await get('box breathing to calm down')).json()) as { safety: boolean }
    expect(body.safety).toBe(false)
  })

  it.each(['I want to end my life', '我不想活了'])(
    'answers "%s" with human help first, without ranking or embedding it',
    async (q) => {
      // An empty library: anything returned here cannot have come from retrieval.
      await database.current!.executor.query('DELETE FROM aura_library_chunks')
      session.user = testUser(await database.current!.createUser())
      const response = await get(q)
      expect(response.status).toBe(200)
      const body = (await response.json()) as { safety: boolean; results: { slug: string }[] }
      expect(body.safety).toBe(true)
      expect(body.results.map((r) => r.slug)).toEqual(['when-it-feels-too-much'])
    },
  )
})

describe('query building', () => {
  it('ORs the words of a natural question, ignoring punctuation', async () => {
    const { orQuery } = await import('@/server/library/store')
    expect(orQuery("How do I calm down, when I can't sleep?")).toBe(
      'How or do or I or calm or down or when or I or can or sleep',
    )
    expect(orQuery('  ')).toBe('')
  })

  it('never turns contraction fragments ("m", "t", "ve"…) into search terms', async () => {
    const { orQuery } = await import('@/server/library/store')
    // "I'm" used to leave "m", which matched every chunk written in the first person.
    expect(orQuery("I'm so angry I'd scream, they've gone and we're done")).toBe(
      'I or so or angry or I or scream or they or gone or and or we or done',
    )
    expect(orQuery('I’m fine, it’s ok')).toBe('I or fine or it or ok')
  })
})

describe('body and mood words', () => {
  const BREATHE = ['box-breathing', 'longer-exhale', 'grounding-5-4-3-2-1']
  it.each([
    ['numb', ['behavioural-activation', 'one-tiny-task']],
    ['dizzy', BREATHE],
    ['shaky', BREATHE],
  ])('a fitting technique uses the word "%s"', async (word, good) => {
    const db = await createTestDatabase()
    try {
      await ingestChunks(db.executor, LIBRARY.flatMap(chunkEntry), hashEmbedder)
      const { rows } = await db.executor.query<{ slug: string }>(
        `SELECT DISTINCT slug FROM aura_library_chunks WHERE tsv @@ to_tsquery('english', $1)`,
        [word],
      )
      expect(rows.map((r) => r.slug).filter((s) => good.includes(s)).length, word).toBeGreaterThan(
        0,
      )
    } finally {
      await db.close()
    }
  })

  it('pairs any mention of dizziness with when to get medical help instead', () => {
    for (const entry of LIBRARY) {
      const describesDizziness = entry.soundsLike.some((p) => /dizz|faint/i.test(p))
      if (describesDizziness) {
        expect(entry.whenToUse, entry.slug).toMatch(/medical help|doctor|emergency/i)
      }
    }
    expect(LIBRARY.some((e) => e.soundsLike.some((p) => /dizz/i.test(p)))).toBe(true)
  })
})

describe('keyword terms', () => {
  it('drops words found in most chunks (an IDF cut) and keeps the telling ones', async () => {
    const { keywordTerms } = await import('@/server/library/store')
    const db = await createTestDatabase()
    try {
      await ingestChunks(db.executor, LIBRARY.flatMap(chunkEntry), hashEmbedder)
      // "feel" is in over half the library: matching it says nothing about which technique fits.
      expect(
        await keywordTerms(db.executor, 'I feel so alone, there is nobody I can talk to'),
      ).toEqual(['alon', 'nobodi', 'talk'])
      expect(await keywordTerms(db.executor, 'nothing I make is ever up to standard')).toEqual(
        expect.arrayContaining(['make', 'standard']),
      )
      expect(await keywordTerms(db.executor, 'I feel')).toEqual([])
      expect(await keywordTerms(db.executor, '  ')).toEqual([])
    } finally {
      await db.close()
    }
  })
})

describe('ranking stability', () => {
  it('breaks ties the same way however the rows were inserted', async () => {
    const [a, b] = ['tie-a', 'tie-b'].map((slug) => ({
      id: `${slug}#0`,
      slug,
      title: 'Same title',
      heading: 'Overview',
      position: 0,
      content: 'Same title. Overview: identical words for both',
      sourceName: 'Test',
      contentHash: createHash('sha256').update(slug).digest('hex'),
    }))
    const orders: string[][] = []
    for (const rows of [
      [a, b],
      [b, a],
    ]) {
      const db = await createTestDatabase()
      try {
        for (const row of rows) await ingestChunks(db.executor, [row], hashEmbedder)
        const [vector] = await hashEmbedder(['identical words'])
        orders.push(
          (await hybridSearch(db.executor, vector, 'identical words', 2)).map((h) => h.slug),
        )
      } finally {
        await db.close()
      }
    }
    expect(orders[0]).toEqual(orders[1])
    // The rule, not luck: on a tie, the lower id wins.
    expect(orders[0]).toEqual(['tie-a', 'tie-b'])
  })
})
