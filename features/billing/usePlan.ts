'use client'

import { useEffect } from 'react'
import { useAuth } from '@clerk/nextjs'
import { create } from 'zustand'
import {
  planSnapshotSchema,
  quotaErrorSchema,
  type PlanSnapshot,
  type QuotaError,
} from '@/features/billing/contracts'
import { canUse, quotaFor, type Feature, type PlanId } from '@/features/billing/plans'

interface PlanStore {
  snapshot: PlanSnapshot | null
  loading: boolean
  load: (force?: boolean) => Promise<void>
  clear: () => void
}

export const usePlanStore = create<PlanStore>()((set, get) => ({
  snapshot: null,
  loading: false,
  async load(force = false) {
    if (get().loading || (get().snapshot && !force)) return
    set({ loading: true })
    try {
      const response = await fetch('/api/billing/plan', { cache: 'no-store' })
      const parsed = planSnapshotSchema.safeParse(await response.json().catch(() => null))
      if (response.ok && parsed.success) set({ snapshot: parsed.data })
    } finally {
      set({ loading: false })
    }
  },
  clear: () => set({ snapshot: null }),
}))

export function usePlan() {
  const { isLoaded, isSignedIn } = useAuth()
  const { snapshot, load, clear, loading } = usePlanStore()

  useEffect(() => {
    if (!isLoaded) return
    if (isSignedIn) void load()
    else clear()
  }, [isLoaded, isSignedIn, load, clear])

  const plan: PlanId = snapshot?.plan ?? 'FREE'
  return {
    plan,
    isPlus: plan === 'PLUS',
    snapshot,
    loading,
    isSignedIn: Boolean(isSignedIn),
    can: (feature: Feature) => canUse(plan, feature),
    limit: (feature: Feature) => quotaFor(plan, feature).limit,
    usage: (feature: Feature) => snapshot?.usage[feature] ?? null,
    refresh: () => load(true),
  }
}

interface UpgradeSheetStore {
  open: boolean
  feature: Feature | null
  reason: string | null
  show: (feature?: Feature | null, reason?: string | null) => void
  hide: () => void
}

export const useUpgradeSheet = create<UpgradeSheetStore>()((set) => ({
  open: false,
  feature: null,
  reason: null,
  show: (feature = null, reason = null) => set({ open: true, feature, reason }),
  hide: () => set({ open: false }),
}))

/** Parses a 402 from a metered route and opens the upgrade sheet. Returns the error if it was one. */
export async function handleQuotaResponse(response: Response): Promise<QuotaError | null> {
  if (response.status !== 402) return null
  const parsed = quotaErrorSchema.safeParse(
    await response
      .clone()
      .json()
      .catch(() => null),
  )
  if (!parsed.success) return null
  useUpgradeSheet.getState().show(parsed.data.error.feature, parsed.data.error.message)
  void usePlanStore.getState().load(true)
  return parsed.data
}
