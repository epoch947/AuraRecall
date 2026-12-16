'use client'

import { useRef, useState } from 'react'
import { motion, useAnimationFrame, useMotionValue, useTransform } from 'framer-motion'
import { Card, Eyebrow } from '@/features/sanctuary/components/ui'
import { BREATH_PATTERNS, breathAt, cycleMs, PHASE_CUES } from '@/features/calm/lib/breath'

/** About a minute per session: long enough to shift, short enough to start. */
const SESSION_MS = 60_000

export default function BreathingOrb() {
  const [patternId, setPatternId] = useState(BREATH_PATTERNS[0].id)
  const [running, setRunning] = useState(false)
  const [cue, setCue] = useState('Tap to breathe')
  const [sessions, setSessions] = useState(0)
  const [note, setNote] = useState<string | null>(null)
  const pattern = BREATH_PATTERNS.find((p) => p.id === patternId)!
  const cycles = Math.ceil(SESSION_MS / cycleMs(pattern))
  const startedAt = useRef(0)
  const lastStep = useRef('')
  const [cycle, setCycle] = useState(0)

  const fill = useMotionValue(0)
  const scale = useTransform(fill, [0, 1], [0.5, 1])
  const halo = useTransform(fill, [0, 1], [0.15, 0.55])

  useAnimationFrame(() => {
    if (!running) return
    const state = breathAt(performance.now() - startedAt.current, pattern)
    if (state.cycle >= cycles) {
      setRunning(false)
      setSessions((n) => n + 1)
      setCue('Well breathed')
      setNote('Notice how you feel now: a little slower, a little softer.')
      fill.set(0)
      return
    }
    fill.set(state.fill)
    const step = `${state.cycle}:${state.stepIndex}`
    if (step !== lastStep.current) {
      lastStep.current = step
      setCue(PHASE_CUES[state.phase])
      setCycle(state.cycle)
      navigator.vibrate?.(state.phase === 'inhale' ? 18 : 8)
    }
  })

  function toggle() {
    if (running) {
      setRunning(false)
      setCue('Paused')
      setNote('Tap the circle to begin again.')
      fill.set(0)
      return
    }
    startedAt.current = performance.now()
    lastStep.current = ''
    setNote(null)
    setRunning(true)
  }

  return (
    <Card className="md:col-span-3">
      <div className="flex items-center justify-between gap-3">
        <Eyebrow>A minute of breath</Eyebrow>
        {sessions > 0 && (
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/40">
            {sessions} done
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={toggle}
        aria-label={running ? 'Pause breathing' : 'Start breathing'}
        className="relative mx-auto mt-4 flex aspect-square w-[min(15rem,70vw)] items-center justify-center rounded-full"
      >
        <span className="absolute inset-0 rounded-full border border-charcoal/10" />
        <motion.span
          style={{ scale, opacity: halo }}
          className="absolute inset-0 rounded-full bg-sage blur-2xl"
        />
        <motion.span
          data-orb
          style={{ scale }}
          className="absolute inset-[6%] rounded-full shadow-[inset_0_-12px_40px_rgba(0,0,0,0.08)]"
        >
          <span
            className="block h-full w-full rounded-full"
            style={{
              background:
                'radial-gradient(circle at 35% 30%, rgb(var(--c-oatmeal)), rgb(var(--c-sage) / 0.85) 70%)',
            }}
          />
        </motion.span>
        <span className="relative px-6 text-center">
          <motion.span
            key={cue}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="block font-serif text-lg text-charcoal"
          >
            {cue}
          </motion.span>
          {running && (
            <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.25em] text-charcoal/45">
              {cycle + 1} / {cycles}
            </span>
          )}
        </span>
      </button>

      <div className="mt-5 flex flex-wrap justify-center gap-1.5">
        {BREATH_PATTERNS.map((p) => (
          <button
            key={p.id}
            type="button"
            title={p.hint}
            disabled={running}
            onClick={() => {
              setPatternId(p.id)
              setNote(null)
            }}
            className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] transition-colors disabled:opacity-40 ${
              p.id === patternId
                ? 'border-charcoal bg-charcoal text-oatmeal'
                : 'border-charcoal/15 text-charcoal/55 hover:border-charcoal/40'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>
      <p className="mt-3 text-center font-serif text-xs text-charcoal/45">{note ?? pattern.hint}</p>
    </Card>
  )
}
