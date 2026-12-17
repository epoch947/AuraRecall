// Retrieval quality check for the Coping Library, with real embeddings.
// Loads the catalogue into an in-process Postgres (PGlite + pgvector, the real
// migrations), then ranks a fixed set of everyday questions exactly as production
// does. Nothing touches the production database.
// Usage: npm run library:eval   (needs OPENAI_API_KEY in the environment or .env.local)
import fs from 'node:fs'
import dotenv from 'dotenv'
import { LIBRARY } from '@/features/sanctuary/library/catalog'
import { openAIEmbedder, type Embedder } from '@/server/ai/embeddings'
import { chunkEntry } from '@/server/library/chunk'
import { ingestChunks, rankTechniques } from '@/server/library/store'
import { createTestDatabase, type TestDatabase } from '@/test/pglite'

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

/** Written before the "sounds like" phrases and never tuned against: checks the fix generalises. */
export const HELD_OUT: EvalCase[] = [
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

async function score(db: TestDatabase, embed: Embedder, label: string, cases: EvalCase[]) {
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
 * Regression floor, set from the 2026-12 tuning (8/10 tuned, 4/5 held-out). Raise it
 * when content improves; a change that lowers either score should not ship.
 */
const FLOOR = { tuned: 8, heldOut: 4 }
const MUST_BE_FIRST = { question: EVAL_CASES[0].question, slug: 'self-compassion-break' }

async function main() {
  for (const file of ['.env', '.env.local']) {
    if (!fs.existsSync(file)) continue
    for (const [k, v] of Object.entries(dotenv.parse(fs.readFileSync(file)))) process.env[k] ??= v
  }
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) throw new Error('OPENAI_API_KEY is required for a real-embedding evaluation')
  const embed = openAIEmbedder(apiKey)
  const db = await createTestDatabase()
  try {
    const chunks = LIBRARY.flatMap(chunkEntry)
    await ingestChunks(db.executor, chunks, embed)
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
