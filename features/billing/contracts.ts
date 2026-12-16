import { z } from 'zod'
import { FEATURES, PLAN_IDS } from '@/features/billing/plans'

export const billingModeSchema = z.enum(['stripe', 'mock', 'off'])
export type BillingMode = z.infer<typeof billingModeSchema>

export const usageSchema = z.object({
  used: z.number().int().nonnegative(),
  limit: z.number().int().nonnegative().nullable(),
  period: z.enum(['day', 'week', 'month', 'lifetime']),
  resetsAt: z.string().nullable(),
})
export type Usage = z.infer<typeof usageSchema>

export const planSnapshotSchema = z.object({
  plan: z.enum(PLAN_IDS),
  billingMode: billingModeSchema,
  status: z.string(),
  renewsAt: z.string().nullable(),
  cancelAtPeriodEnd: z.boolean(),
  canManage: z.boolean(),
  usage: z.record(z.enum(FEATURES), usageSchema),
})
export type PlanSnapshot = z.infer<typeof planSnapshotSchema>

export const checkoutRequestSchema = z.object({
  interval: z.enum(['month', 'year']).default('month'),
})

export const redirectResponseSchema = z.object({ url: z.string().min(1) })

export const quotaErrorSchema = z.object({
  error: z.object({
    code: z.enum(['QUOTA_EXCEEDED', 'PLUS_REQUIRED']),
    feature: z.enum(FEATURES),
    limit: z.number().nullable(),
    resetsAt: z.string().nullable(),
    message: z.string(),
  }),
})
export type QuotaError = z.infer<typeof quotaErrorSchema>
