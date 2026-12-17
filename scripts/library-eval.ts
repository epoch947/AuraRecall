// Retrieval quality check for the Coping Library, with real embeddings.
// Loads the catalogue into an in-process Postgres (PGlite + pgvector, the real
// migrations), then ranks a fixed set of everyday questions exactly as production
// does. Nothing touches the production database.
// Usage: npm run library:eval        in-process PGlite (quick, no Docker)
//        npm run library:eval:pg     real Postgres + pgvector, matching production. Start one with:
//          docker run -d --name aura-eval-pg -e POSTGRES_PASSWORD=eval -e POSTGRES_DB=eval //            -p 127.0.0.1:54329:5432 pgvector/pgvector:0.8.1-pg17
//        or point EVAL_DATABASE_URL at any non-production Postgres with pgvector.
// Needs OPENAI_API_KEY in the environment or .env.local.
import fs from 'node:fs'
import dotenv from 'dotenv'
import pg from 'pg'
import { LIBRARY } from '@/features/sanctuary/library/catalog'
import { openAIEmbedder, type Embedder } from '@/server/ai/embeddings'
import { chunkEntry } from '@/server/library/chunk'
import { ingestChunks, rankTechniques, type Queryable } from '@/server/library/store'
import { createTestDatabase } from '@/test/pglite'

const LOCAL_EVAL_DB = 'postgres://postgres:eval@127.0.0.1:54329/eval'

interface EvalDatabase {
  executor: Queryable
  label: string
  close: () => Promise<void>
}

/**
 * Real Postgres when asked (closest to production: same full-text dictionaries and
 * HNSW index); otherwise in-process PGlite. On Postgres everything happens in a
 * throwaway schema that is dropped afterwards, and the production database is refused.
 */
async function openEvalDatabase(): Promise<EvalDatabase> {
  if (!process.argv.includes('--postgres')) {
    const db = await createTestDatabase()
    return { executor: db.executor, label: 'PGlite (in-process)', close: () => db.close() }
  }
  const url = process.env.EVAL_DATABASE_URL || LOCAL_EVAL_DB
  if (process.env.DATABASE_URL && url === process.env.DATABASE_URL) {
    throw new Error('Refusing to evaluate on the production database')
  }
  const client = new pg.Client({ connectionString: url })
  await client.connect()
  const schema = `library_eval_${process.pid}_${Date.now()}`
  await client.query('CREATE EXTENSION IF NOT EXISTS vector')
  await client.query(`CREATE SCHEMA ${schema}`)
  await client.query(`SET search_path TO ${schema}, public`)
  await client.query(fs.readFileSync('database/migrations/005_coping_library.sql', 'utf8'))
  const { rows } = await client.query('SHOW server_version')
  return {
    executor: client,
    label: `Postgres ${rows[0].server_version}, schema ${schema}`,
    close: async () => {
      await client.query(`DROP SCHEMA ${schema} CASCADE`)
      await client.end()
    },
  }
}

type EvalCase = { question: string; good: string[] }

/** Each question lists the techniques that would be a good first answer. */
export const EVAL_CASES: EvalCase[] = [
  { question: 'I feel like everything I do is never good enough', good: ['self-compassion-break'] },
  { question: "I can't switch off my brain at night", good: ['sleep-wind-down'] },
  {
    question: 'my chest is tight and my heart is racing',
    good: ['box-breathing', 'longer-exhale', 'grounding-5-4-3-2-1'],
  },
  {
    question: 'I keep having panic attacks before meetings',
    good: ['box-breathing', 'longer-exhale', 'grounding-5-4-3-2-1', 'when-it-feels-too-much'],
  },
  {
    question: 'I have no motivation to do anything anymore',
    good: ['behavioural-activation', 'one-tiny-task'],
  },
  { question: 'I keep worrying about everything that could go wrong', good: ['worry-time'] },
  { question: 'I snapped at my partner and I am still furious', good: ['anger-pause'] },
  { question: 'I feel so alone, there is nobody I can talk to', good: ['reach-out'] },
  {
    question: 'I hate myself for the mistake I made at work',
    good: ['self-compassion-break', 'letter-from-a-friend'],
  },
  {
    question: 'the same negative thought keeps going round in my head',
    good: ['reframe-a-thought', 'thought-record'],
  },
]

/**
 * The first held-out set (2026-12-17). Once "angry" was used to tune the anger
 * technique it stopped being unseen, so these joined the evaluation set.
 */
const RETIRED_HELD_OUT: EvalCase[] = [
  {
    question: 'nothing I make is ever up to standard',
    good: ['self-compassion-break', 'letter-from-a-friend'],
  },
  {
    question: "my hands are shaking and I can't breathe properly",
    good: ['box-breathing', 'longer-exhale', 'grounding-5-4-3-2-1'],
  },
  { question: "I'm so angry I could scream", good: ['anger-pause'] },
  { question: "I've been isolating and haven't seen anyone in weeks", good: ['reach-out'] },
  { question: 'lying awake replaying the whole day', good: ['sleep-wind-down', 'worry-time'] },
]
EVAL_CASES.push(...RETIRED_HELD_OUT)

/**
 * Second held-out set, written before the tie-break, contraction and "angry" changes.
 * Retired to the evaluation set once "numb" and "dizzy" content was written for two of it.
 */
const RETIRED_HELD_OUT_2: EvalCase[] = [
  { question: "I'm fuming and want to throw something", good: ['anger-pause'] },
  {
    question: "I can't stop comparing myself to everyone and feeling worthless",
    good: ['self-compassion-break', 'letter-from-a-friend', 'reframe-a-thought'],
  },
  {
    question: 'every evening my thoughts spin and I cannot sleep',
    good: ['sleep-wind-down', 'worry-time'],
  },
  {
    question: 'I feel numb and stuck on the sofa all day',
    good: ['behavioural-activation', 'one-tiny-task'],
  },
  {
    question: 'my thoughts are racing and I feel dizzy and shaky',
    good: ['box-breathing', 'longer-exhale', 'grounding-5-4-3-2-1'],
  },
]
EVAL_CASES.push(...RETIRED_HELD_OUT_2)

/**
 * Third held-out set, written before the "numb" and "dizzy" content and never tuned
 * against. It paraphrases both on purpose ("flat", "light-headed") with words the
 * new content avoids, so it checks meaning, not shared words.
 */
export const HELD_OUT: EvalCase[] = [
  {
    question: "everything feels flat and I don't care about anything",
    good: ['behavioural-activation', 'one-tiny-task'],
  },
  {
    question: 'I get light-headed and my legs go weak when I am stressed',
    good: ['box-breathing', 'longer-exhale', 'grounding-5-4-3-2-1'],
  },
  { question: "I'm irritated with everyone today", good: ['anger-pause'] },
  { question: 'I keep scrolling on my phone until 3am', good: ['screen-curfew'] },
  { question: "I don't know why I'm so upset", good: ['name-the-feeling'] },
]

async function score(db: EvalDatabase, embed: Embedder, label: string, cases: EvalCase[]) {
  const vectors = await embed(cases.map((c) => c.question))
  let top1 = 0
  let top3 = 0
  console.log(`\n${label}`)
  for (const [i, c] of cases.entries()) {
    const slugs = (await rankTechniques(db.executor, vectors[i], c.question, 3)).map((h) => h.slug)
    const first = c.good.includes(slugs[0])
    top1 += first ? 1 : 0
    top3 += slugs.some((s) => c.good.includes(s)) ? 1 : 0
    console.log(`${first ? '✓' : '✗'} ${c.question}\n    → ${slugs.join(' | ')}`)
  }
  console.log(`top-1 ${top1}/${cases.length} · top-3 ${top3}/${cases.length}`)
  return { top1 }
}

/**
 * Regression floor, measured on real Postgres (`library:eval:pg`): 20/20 tuned after the
 * "numb" and "dizzy" content. The held-out floor is the third set's baseline (2/5,
 * unchanged by that content: it paraphrases), not the second set's 3/5. Raise it when
 * content improves; a change that lowers either score should not ship.
 */
const FLOOR = { tuned: 20, heldOut: 2 }
const MUST_BE_FIRST = { question: EVAL_CASES[0].question, slug: 'self-compassion-break' }

async function main() {
  for (const file of ['.env', '.env.local']) {
    if (!fs.existsSync(file)) continue
    for (const [k, v] of Object.entries(dotenv.parse(fs.readFileSync(file)))) process.env[k] ??= v
  }
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY is required for a real-embedding evaluation')
  const embed = openAIEmbedder(apiKey)
  const db = await openEvalDatabase()
  console.log(`Database: ${db.label}`)
  try {
    const chunks = LIBRARY.flatMap(chunkEntry)
    if (process.argv.includes('--two-batch')) {
      // Mirror production's history: the original chunks first, "In your words" added later.
      await ingestChunks(
        db.executor,
        chunks.filter((c) => c.heading !== 'In your words'),
        embed,
      )
      await ingestChunks(
        db.executor,
        chunks.filter((c) => c.heading === 'In your words'),
        embed,
      )
    } else {
      await ingestChunks(db.executor, chunks, embed)
    }
    const tuned = await score(db, embed, 'Evaluation set', EVAL_CASES)
    const heldOut = await score(db, embed, 'Held-out set (not tuned against)', HELD_OUT)
    const [vector] = await embed([MUST_BE_FIRST.question])
    const [top] = await rankTechniques(db.executor, vector, MUST_BE_FIRST.question, 1)
    const failures = [
      top?.slug !== MUST_BE_FIRST.slug &&
        `"${MUST_BE_FIRST.question}" no longer returns ${MUST_BE_FIRST.slug} first`,
      tuned.top1 < FLOOR.tuned && `evaluation top-1 fell below ${FLOOR.tuned}`,
      heldOut.top1 < FLOOR.heldOut && `held-out top-1 fell below ${FLOOR.heldOut}`,
    ].filter(Boolean)
    console.log(
      `\n${chunks.length} chunks · ${failures.length ? `FAIL: ${failures.join('; ')}` : 'PASS (at or above the regression floor)'}`,
    )
    if (failures.length) process.exitCode = 1
  } finally {
    await db.close()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
