'use client'

import { motion } from 'framer-motion'
import { HeartHandshake, X } from 'lucide-react'
import { SAFE_HARBOR_RESOURCES } from '@/features/sanctuary/lib/safety'

export default function SafeHarborNote({ onDismiss }: { onDismiss: () => void }) {
  return (
    <motion.aside
      role="note"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.8 }}
      className="relative rounded-2xl border border-charcoal/10 bg-oatmeal/85 p-4 pr-10 backdrop-blur"
    >
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="absolute right-3 top-3 text-charcoal/30 hover:text-charcoal/70"
      >
        <X size={13} strokeWidth={1.5} />
      </button>
      <div className="flex items-start gap-3">
        <HeartHandshake size={16} strokeWidth={1.5} className="mt-0.5 shrink-0 text-charcoal/60" />
        <div>
          <p className="font-serif text-sm leading-relaxed text-charcoal/80">
            It sounds like you are carrying something very heavy. You do not have to hold it alone —
            a real person can listen right now.
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {SAFE_HARBOR_RESOURCES.map((r) => (
              <a
                key={r.name}
                href={r.href}
                target={r.href.startsWith('http') ? '_blank' : undefined}
                rel="noreferrer"
                className="font-mono text-[10px] tracking-wide text-charcoal/60 underline-offset-2 hover:underline"
              >
                {r.region}: {r.contact}
              </a>
            ))}
          </div>
        </div>
      </div>
    </motion.aside>
  )
}
