'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Wind } from 'lucide-react'
import { Card, Eyebrow } from '@/features/sanctuary/components/ui'
import { driftParticles, MAX_RELEASE_CHARS, type DriftParticle } from '@/features/calm/lib/aura'

const DRIFT_SECONDS = 2.6

/**
 * Write a worry, then watch it come apart and float away. Nothing is stored or
 * sent: the point is the gesture of setting a thought down.
 */
export default function LetItDrift() {
  const reduced = useReducedMotion()
  const [text, setText] = useState('')
  const [particles, setParticles] = useState<DriftParticle[] | null>(null)
  const [settled, setSettled] = useState(false)

  useEffect(() => {
    if (!particles) return
    const last = Math.max(0, ...particles.map((p) => p.delay))
    const timer = setTimeout(() => setSettled(true), (last + DRIFT_SECONDS) * 1000)
    return () => clearTimeout(timer)
  }, [particles])

  function release() {
    if (!text.trim()) return
    setParticles(driftParticles(text))
    setText('')
    setSettled(false)
  }

  function again() {
    setParticles(null)
    setSettled(false)
  }

  return (
    <Card className="flex flex-col md:col-span-3">
      <Eyebrow>Let it drift</Eyebrow>
      <div className="relative mt-4 flex min-h-[11rem] flex-1 flex-col">
        <AnimatePresence mode="wait">
          {!particles && (
            <motion.form
              key="write"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              onSubmit={(event) => {
                event.preventDefault()
                release()
              }}
              className="flex flex-1 flex-col"
            >
              <textarea
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault()
                    release()
                  }
                }}
                maxLength={MAX_RELEASE_CHARS}
                rows={3}
                placeholder="A worry you’d like to put down…"
                aria-label="A worry to let go of"
                className="w-full flex-1 resize-none rounded-xl border border-charcoal/10 bg-oatmeal/60 p-3 font-serif text-base text-charcoal placeholder:text-charcoal/35 focus:border-charcoal/30 focus:outline-none"
              />
              <div className="mt-3 flex items-center justify-between gap-3">
                <p className="font-serif text-xs text-charcoal/45">Never saved, never sent.</p>
                <button
                  type="submit"
                  disabled={!text.trim()}
                  className="inline-flex items-center gap-2 rounded-full bg-charcoal px-4 py-2 font-mono text-[10px] uppercase tracking-[0.22em] text-oatmeal transition-opacity disabled:opacity-30"
                >
                  <Wind size={12} strokeWidth={1.6} /> Release
                </button>
              </div>
            </motion.form>
          )}

          {particles && (
            <motion.div
              key="drift"
              initial={{ opacity: 1 }}
              animate={{ opacity: 1 }}
              className="flex flex-1 flex-col items-center justify-center text-center"
            >
              {!settled ? (
                <p aria-hidden="true" className="font-serif text-lg leading-relaxed text-charcoal">
                  {particles.map((p, i) => (
                    <motion.span
                      key={i}
                      className="inline-block whitespace-pre"
                      initial={{ opacity: 1, x: 0, y: 0, rotate: 0, filter: 'blur(0px)' }}
                      animate={
                        reduced
                          ? { opacity: 0 }
                          : { opacity: 0, x: p.x, y: p.y, rotate: p.rotate, filter: 'blur(4px)' }
                      }
                      transition={{
                        duration: DRIFT_SECONDS,
                        delay: reduced ? 0.4 : p.delay,
                        ease: [0.2, 0.6, 0.3, 1],
                      }}
                    >
                      {p.char}
                    </motion.span>
                  ))}
                </p>
              ) : (
                <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                  <p className="font-serif text-lg text-charcoal">It’s drifted away.</p>
                  <p className="mt-1 font-serif text-sm text-charcoal/55">
                    You can pick it up again later, if you ever need to.
                  </p>
                  <button
                    type="button"
                    onClick={again}
                    className="mt-4 font-mono text-[9px] uppercase tracking-[0.22em] text-charcoal/45 hover:text-charcoal"
                  >
                    Release another
                  </button>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Card>
  )
}
