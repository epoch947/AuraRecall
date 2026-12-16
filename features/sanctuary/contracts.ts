import { z } from 'zod'

export const COMPANION_MAX_EXCERPTS = 8

export const companionRequestSchema = z.object({
  question: z.string().trim().min(3).max(500),
  excerpts: z
    .array(
      z.object({
        date: z.string().trim().min(1).max(40),
        text: z.string().trim().min(1).max(1200),
        insight: z.string().trim().max(500).optional(),
      }),
    )
    .max(COMPANION_MAX_EXCERPTS),
})
export type CompanionRequest = z.infer<typeof companionRequestSchema>

export const companionResponseSchema = z.object({
  answer: z.string().trim().min(1).max(1500),
  citedDates: z.array(z.string().max(40)).max(COMPANION_MAX_EXCERPTS).default([]),
})
export type CompanionResponse = z.infer<typeof companionResponseSchema>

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
