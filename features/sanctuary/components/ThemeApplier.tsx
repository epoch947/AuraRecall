'use client'

import { useEffect } from 'react'
import { usePlan } from '@/features/billing/usePlan'
import { resolveTheme } from '@/features/sanctuary/lib/themes'
import { useSanctuaryStore } from '@/features/sanctuary/store/useSanctuaryStore'

export default function ThemeApplier() {
  const themeId = useSanctuaryStore((s) => s.themeId)
  const { can, snapshot } = usePlan()
  const plusUnlocked = can('themes')

  useEffect(() => {
    // Wait for the plan before falling back, so Plus themes do not flash to Washi on load.
    if (!snapshot && themeId !== 'washi') return
    const theme = resolveTheme(themeId, plusUnlocked)
    const root = document.documentElement
    for (const [name, channels] of Object.entries(theme.colors)) {
      root.style.setProperty(`--c-${name}`, channels)
    }
  }, [themeId, plusUnlocked, snapshot])

  return null
}
