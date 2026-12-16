'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import type { EchoRecord } from '@/features/journal/contracts'
import { Card } from '@/features/sanctuary/components/ui'
import { fireflyLayout } from '@/features/calm/lib/aura'

/**
 * Every entry becomes a firefly in a jar of night. Tapping one brings back the
 * line the echo gave you that day: proof, in light, of how far you've come.
 */
export default function LightJar({
  echoes,
  onWrite,
}: {
  echoes: EchoRecord[]
  onWrite: () => void
}) {
  const reduced = useReducedMotion()
  const recent = useMemo(
    () => [...echoes].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [echoes],
  )
  const flies = useMemo(() => fireflyLayout(recent), [recent])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const selected = recent.find((e) => e.id === selectedId)

  return (
    <Card tone="ink" className="relative overflow-hidden md:col-span-6">
      <div className="relative z-10 flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-oatmeal/50">
          Your jar of light
        </p>
        <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-oatmeal/40">
          {echoes.length === 0
            ? 'No lights yet'
            : `${echoes.length} light${echoes.length === 1 ? '' : 's'} kindled`}
        </p>
      </div>

      <div className="relative mt-3 h-56 sm:h-64">
        {flies.map((fly, i) => (
          <motion.button
            key={fly.id}
            type="button"
            aria-label={`Entry from ${new Date(recent[i].createdAt).toLocaleDateString()}`}
            onClick={() => setSelectedId(fly.id === selectedId ? null : fly.id)}
            className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full p-2"
            style={{ left: `${fly.x}%`, top: `${fly.y}%` }}
            whileHover={{ scale: 1.8 }}
            whileTap={{ scale: 1.4 }}
            animate={
              reduced
                ? undefined
                : { y: [0, -6, 0, 4, 0], x: [0, 3, 0, -3, 0], opacity: [0.45, 1, 0.6, 1, 0.45] }
            }
            transition={{
              duration: fly.period * 2,
              delay: fly.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
          >
            <span
              className="block rounded-full"
              style={{
                width: fly.size,
                height: fly.size,
                background: fly.color,
                boxShadow: `0 0 ${fly.size * 2}px ${fly.size / 2}px ${fly.color}`,
                outline: fly.id === selectedId ? '1px solid rgba(255,255,255,0.8)' : undefined,
                outlineOffset: 3,
              }}
            />
          </motion.button>
        ))}

        {echoes.length === 0 && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-center">
            <motion.span
              className="h-2 w-2 rounded-full bg-oatmeal/40"
              animate={reduced ? undefined : { opacity: [0.2, 0.7, 0.2] }}
              transition={{ duration: 3, repeat: Infinity }}
            />
            <p className="font-serif text-sm text-oatmeal/60">Your first light is waiting.</p>
            <button
              type="button"
              onClick={onWrite}
              className="rounded-full border border-oatmeal/30 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.22em] text-oatmeal/80 hover:border-oatmeal/70"
            >
              Kindle it
            </button>
          </div>
        )}
      </div>

      <AnimatePresence mode="wait">
        <motion.p
          key={selected?.id ?? 'hint'}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          className="relative z-10 min-h-[3rem] font-serif text-sm leading-relaxed text-oatmeal/75"
        >
          {selected ? (
            <>
              <span className="mr-2 font-mono text-[9px] uppercase tracking-[0.2em] text-oatmeal/45">
                {new Date(selected.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
              {selected.insight || 'You showed up and wrote. That was enough.'}
            </>
          ) : echoes.length > 0 ? (
            'Each light is a day you showed up for yourself. Touch one to remember it.'
          ) : null}
        </motion.p>
      </AnimatePresence>
    </Card>
  )
}
