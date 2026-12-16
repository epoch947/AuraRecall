'use client'

import type { ReactNode } from 'react'
import { Lock } from 'lucide-react'
import type { Feature } from '@/features/billing/plans'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'

/** Shows a softly blurred preview of a locked feature with a single, clear way in. */
export default function PlusLock({
  feature,
  children,
  preview,
  cta = 'Unlock with Aura+',
}: {
  feature: Feature
  children: ReactNode
  preview?: ReactNode
  cta?: string
}) {
  const { can } = usePlan()
  const show = useUpgradeSheet((s) => s.show)
  if (can(feature)) return <>{children}</>

  return (
    <div className="relative">
      <div aria-hidden="true" className="pointer-events-none select-none blur-[5px] opacity-60">
        {preview ?? children}
      </div>
      <div className="absolute inset-0 flex items-center justify-center">
        <button
          type="button"
          onClick={() => show(feature)}
          className="inline-flex items-center gap-2 rounded-full bg-charcoal px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.22em] text-oatmeal shadow-lg transition-transform hover:scale-[1.03]"
        >
          <Lock size={11} strokeWidth={1.75} />
          {cta}
        </button>
      </div>
    </div>
  )
}
