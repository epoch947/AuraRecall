// Embeds the Coping Library into aura_library_chunks. Idempotent: unchanged chunks are skipped.
// Usage: npm run library:ingest   (needs DATABASE_URL and OPENAI_API_KEY in the environment or .env)
import fs from 'node:fs'
import dotenv from 'dotenv'
import pg from 'pg'
import { LIBRARY } from '@/features/sanctuary/library/catalog'
import { openAIEmbedder } from '@/server/ai/embeddings'
import { chunkEntry } from '@/server/library/chunk'
import { ingestChunks } from '@/server/library/store'

for (const file of ['.env', '.env.local']) {
  if (!fs.existsSync(file)) continue
  for (const [key, value] of Object.entries(dotenv.parse(fs.readFileSync(file)))) {
    if (process.env[key] === undefined) process.env[key] = value
  }
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL
  const apiKey = process.env.OPENAI_API_KEY
  if (!databaseUrl) throw new Error('DATABASE_URL is required')
  // Real embeddings only: the deterministic test embedder must never reach a real database.
  if (!apiKey) throw new Error('OPENAI_API_KEY is required to embed the library')

  const url = new URL(databaseUrl)
  if (url.searchParams.get('sslmode') === 'require') url.searchParams.set('sslmode', 'verify-full')
  const client = new pg.Client({
    connectionString: url.toString(),
    application_name: 'aura-library-ingest',
  })
  await client.connect()
  try {
    const chunks = LIBRARY.flatMap(chunkEntry)
    const result = await ingestChunks(client, chunks, openAIEmbedder(apiKey))
    console.log(`Library: ${LIBRARY.length} techniques, ${chunks.length} chunks`, result)
  } finally {
    await client.end()
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
