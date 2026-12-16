import { z } from 'zod'
import type { EchoRecord } from '@/features/journal/contracts'
import { capsuleSchema, type Capsule } from './capsules'

export const echoRecordSchema = z.object({
  id: z.string().min(1),
  createdAt: z.string().min(1),
  originalText: z.string(),
  semanticColor: z.string(),
  weather: z.string(),
  imageUrl: z.string().nullable(),
  insight: z.string(),
  promptId: z.string().optional(),
  mode: z.enum(['text', 'voice']).optional(),
})

export const archiveSchema = z.object({
  app: z.literal('aura-recall'),
  version: z.literal(1),
  exportedAt: z.string(),
  echoes: z.array(echoRecordSchema),
  capsules: z.array(capsuleSchema).default([]),
})
export type ArchiveFile = z.infer<typeof archiveSchema>

export function buildArchive(
  echoes: EchoRecord[],
  capsules: Capsule[],
  now = new Date(),
): ArchiveFile {
  return { app: 'aura-recall', version: 1, exportedAt: now.toISOString(), echoes, capsules }
}

export function parseArchive(raw: unknown): ArchiveFile | null {
  const parsed = archiveSchema.safeParse(typeof raw === 'string' ? safeJson(raw) : raw)
  return parsed.success ? parsed.data : null
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return null
  }
}

/** Union by id, oldest first. Existing local copies win over incoming duplicates. */
export function mergeById<T extends { id: string; createdAt: string }>(
  current: T[],
  incoming: T[],
): T[] {
  const byId = new Map(incoming.map((item) => [item.id, item]))
  for (const item of current) byId.set(item.id, item)
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
}
