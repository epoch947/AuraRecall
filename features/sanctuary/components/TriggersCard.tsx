'use client'

import { useMemo } from 'react'
import { Lock } from 'lucide-react'
import type { EchoRecord } from '@/features/journal/contracts'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import { Card, Eyebrow } from '@/features/sanctuary/components/ui'
import { findTriggers, MIN_ENTRIES, type Trigger } from '@/features/sanctuary/lib/triggers'

function Row({ t, side }: { t: Trigger; side: 'hard' | 'light' }) {
  return (
    <li className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="font-serif text-base text-charcoal">“{t.term}”</span>
      <span className="font-mono text-[10px] text-charcoal/45">
        {t.hardCount} of {t.count} {side === 'hard' ? 'harder' : 'lighter'} days · ×{t.lift}
      </span>
    </li>
  )
}

/** Local pattern finding: which themes tend to show up on harder and lighter days. */
export default function TriggersCard({ echoes }: { echoes: EchoRecord[] }) {
  const report = useMemo(() => findTriggers(echoes), [echoes])
  const { limit } = usePlan()
  const show = useUpgradeSheet((s) => s.show)
  const allowed = limit('triggers') ?? Infinity
  const hidden = Math.max(0, report.hard.length + report.light.length - allowed)

  return (
    <Card className="md:col-span-2">
      <Eyebrow>What tends to come with harder days</Eyebrow>
      {!report.ready ? (
        <p className="mt-3 font-serif text-sm text-charcoal/60">
          Patterns appear after {MIN_ENTRIES} entries. You have {report.entries}; keep writing and
          they will surface here.
        </p>
      ) : !report.hard.length && !report.light.length ? (
        <p className="mt-3 font-serif text-sm text-charcoal/60">
          No theme stands out yet. That can be good news.
        </p>
      ) : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/45">
              Often on harder days
            </p>
            <ul>
              {report.hard.slice(0, allowed).map((t) => (
                <Row key={t.term} t={t} side="hard" />
              ))}
            </ul>
          </div>
          <div>
            <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/45">
              Often on lighter days
            </p>
            <ul>
              {report.light.slice(0, Math.max(0, allowed - report.hard.length)).map((t) => (
                <Row key={t.term} t={t} side="light" />
              ))}
            </ul>
          </div>
        </div>
      )}
      {report.ready && hidden > 0 && (
        <button
          type="button"
          onClick={() => show('triggers')}
          className="mt-3 inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/55 hover:text-charcoal"
        >
          <Lock size={10} /> {hidden} more pattern{hidden === 1 ? '' : 's'} with Aura+
        </button>
      )}
      <p className="mt-3 font-serif text-xs text-charcoal/45">
        Found on this device by counting which words appear more often than usual on each kind of
        day. Patterns are hints, not causes.
      </p>
    </Card>
  )
}
