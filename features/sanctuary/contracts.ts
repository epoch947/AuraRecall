import { z } from 'zod'

export const MAX_AUDIO_BYTES = 10 * 1024 * 1024
export const transcriptionResponseSchema = z.object({ text: z.string() })

export const MAX_VAULT_CIPHERTEXT = 7_500_000
export const vaultUploadSchema = z.object({
  ciphertext: z
    .string()
    .min(1)
    .max(MAX_VAULT_CIPHERTEXT)
    .regex(/^[A-Za-z0-9+/]+=*$/),
  iv: z.string().length(16),
  salt: z.string().length(24),
  formatVersion: z.number().int().positive(),
  entryCount: z.number().int().nonnegative().max(100_000),
})
export type VaultUpload = z.infer<typeof vaultUploadSchema>

export const vaultSnapshotSchema = vaultUploadSchema.extend({
  byteSize: z.number().int(),
  updatedAt: z.string(),
})
export type VaultSnapshotResponse = z.infer<typeof vaultSnapshotSchema>

/* ---------- Coping Library ---------- */

export const librarySearchQuerySchema = z.string().trim().min(1).max(200)

export const libraryResultSchema = z.object({
  slug: z.string(),
  title: z.string(),
  heading: z.string(),
  excerpt: z.string(),
  source: z.string(),
  score: z.number(),
})
export type LibraryResultDTO = z.infer<typeof libraryResultSchema>
export const librarySearchResponseSchema = z.object({
  results: z.array(libraryResultSchema),
  /** True when the search carried crisis language: show human help first. */
  safety: z.boolean().default(false),
})
