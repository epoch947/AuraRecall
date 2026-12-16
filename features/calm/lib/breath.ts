export type BreathPhase = 'inhale' | 'hold' | 'exhale' | 'rest'

export interface BreathPattern {
  id: string
  name: string
  hint: string
  steps: { phase: BreathPhase; ms: number }[]
}

/** Paced breathing patterns; each lengthens the exhale or steadies the rhythm. */
export const BREATH_PATTERNS: BreathPattern[] = [
  {
    id: 'resonance',
    name: 'Resonance',
    hint: 'Six slow breaths a minute',
    steps: [
      { phase: 'inhale', ms: 4000 },
      { phase: 'exhale', ms: 6000 },
    ],
  },
  {
    id: 'box',
    name: 'Box',
    hint: 'Four even sides',
    steps: [
      { phase: 'inhale', ms: 4000 },
      { phase: 'hold', ms: 4000 },
      { phase: 'exhale', ms: 4000 },
      { phase: 'rest', ms: 4000 },
    ],
  },
  {
    id: '478',
    name: '4 · 7 · 8',
    hint: 'A long, quiet exhale',
    steps: [
      { phase: 'inhale', ms: 4000 },
      { phase: 'hold', ms: 7000 },
      { phase: 'exhale', ms: 8000 },
    ],
  },
]

export const PHASE_CUES: Record<BreathPhase, string> = {
  inhale: 'Breathe in',
  hold: 'Hold softly',
  exhale: 'Let it go',
  rest: 'Rest',
}

const easeInOut = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2

export function cycleMs(pattern: BreathPattern) {
  return pattern.steps.reduce((sum, step) => sum + step.ms, 0)
}

/** Where a breathing session is after `elapsedMs`. `fill` is the orb size, 0 (empty) to 1 (full). */
export function breathAt(elapsedMs: number, pattern: BreathPattern) {
  const total = cycleMs(pattern)
  const elapsed = Math.max(0, elapsedMs)
  const cycle = Math.floor(elapsed / total)
  let t = elapsed % total
  let fill = 0
  for (const [index, step] of pattern.steps.entries()) {
    if (t < step.ms) {
      const progress = t / step.ms
      if (step.phase === 'inhale') fill = easeInOut(progress)
      else if (step.phase === 'exhale') fill = 1 - easeInOut(progress)
      return { phase: step.phase, stepIndex: index, progress, fill, cycle }
    }
    t -= step.ms
    fill = step.phase === 'inhale' ? 1 : step.phase === 'exhale' ? 0 : fill
  }
  return { phase: pattern.steps[0].phase, stepIndex: 0, progress: 0, fill: 0, cycle: cycle + 1 }
}
