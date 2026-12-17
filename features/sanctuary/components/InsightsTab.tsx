'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { Moon } from 'lucide-react'
import type { EchoRecord } from '@/features/journal/contracts'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import { usePlan } from '@/features/billing/usePlan'
import { Button, Card, Eyebrow } from '@/features/sanctuary/components/ui'
import { FAMILY_META } from '@/features/sanctuary/lib/color'
import { computeInsights } from '@/features/sanctuary/lib/insights'
import Link from 'next/link'
import TriggersCard from '@/features/sanctuary/components/TriggersCard'

export default function InsightsTab({ echoes }: { echoes: EchoRecord[] }) {
  const insights = useMemo(() => computeInsights(echoes), [echoes])
  const viewArchive = useRitualStore((s) => s.viewArchive)
  const router = useRouter()
  const { usage } = usePlan()
  const moon = usage('moonReport')

  if (insights.total < 3) {
    return (
      <Card className="py-14 text-center">
        <p className="font-serif text-xl text-charcoal">Your patterns are still forming.</p>
        <p className="mx-auto mt-2 max-w-sm font-serif text-sm text-charcoal/55">
          Insights appear after three entries. You have {insights.total}. Each one teaches the
          sanctuary a little more about your weather.
        </p>
      </Card>
    )
  }

  const maxCount = Math.max(...insights.weekdays.map((d) => d.count), 1)

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card className="md:col-span-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Eyebrow>Emotional palette</Eyebrow>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/35">
            {insights.total} entries · ~{insights.averageLength} characters each
          </p>
        </div>
        {insights.dominant && (
          <p className="mt-3 font-serif text-xl text-charcoal">
            Mostly{' '}
            <span className="italic">{FAMILY_META[insights.dominant].label.toLowerCase()}</span>{' '}
            lately.
          </p>
        )}
        <div className="mt-5 flex h-3 overflow-hidden rounded-full">
          {insights.families
            .filter((f) => f.count > 0)
            .map((f) => (
              <div
                key={f.family}
                style={{
                  width: `${f.share * 100}%`,
                  backgroundColor: FAMILY_META[f.family].swatch,
                }}
                title={`${FAMILY_META[f.family].label}: ${Math.round(f.share * 100)}%`}
              />
            ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
          {insights.families.map((f) => (
            <span
              key={f.family}
              className="flex items-center gap-1.5 font-mono text-[10px] text-charcoal/60"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: FAMILY_META[f.family].swatch }}
              />
              {FAMILY_META[f.family].label} {Math.round(f.share * 100)}%
            </span>
          ))}
        </div>
      </Card>

      <Card>
        <Eyebrow>Weekly rhythm</Eyebrow>
        <p className="mt-3 font-serif text-base text-charcoal/75">
          {insights.brightestDay
            ? `${insights.brightestDay} is your brightest day.`
            : 'Not enough days yet.'}
        </p>
        <div className="mt-5 flex h-32 items-end justify-between gap-2">
          {insights.weekdays.map((d) => (
            <div key={d.day} className="flex h-full flex-1 flex-col items-center gap-2">
              <div className="flex w-full flex-1 items-end justify-center">
                <div
                  className="w-full max-w-7 rounded-t-md"
                  style={{
                    height: `${Math.max(6, (d.count / maxCount) * 100)}%`,
                    backgroundColor:
                      d.brightness === null
                        ? 'rgb(var(--c-charcoal) / 0.06)'
                        : `hsl(200, 14%, ${d.brightness}%)`,
                  }}
                  title={
                    d.brightness === null
                      ? 'No entries'
                      : `${d.count} entries · brightness ${d.brightness}`
                  }
                />
              </div>
              <span className="font-mono text-[9px] uppercase text-charcoal/40">{d.day}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 font-mono text-[9px] tracking-wider text-charcoal/35">
          Height: how often you write · Tone: how light it feels
        </p>
      </Card>

      <Card>
        <Eyebrow>Words you return to</Eyebrow>
        <div className="mt-4 flex flex-wrap gap-2">
          {insights.topWords.length === 0 && (
            <p className="font-serif text-sm text-charcoal/50">No repeated words yet.</p>
          )}
          {insights.topWords.map((w, i) => (
            <span
              key={w.word}
              className="rounded-full border border-charcoal/10 px-3 py-1 font-serif text-charcoal/75"
              style={{ fontSize: `${Math.max(12, 19 - i)}px` }}
            >
              {w.word}
              <span className="ml-1.5 font-mono text-[9px] text-charcoal/35">{w.count}</span>
            </span>
          ))}
        </div>
      </Card>

      <Card>
        <Eyebrow>Weather and you</Eyebrow>
        <ul className="mt-4 flex flex-col gap-2.5">
          {insights.weather.map((w) => (
            <li key={w.label} className="flex items-center gap-3">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: FAMILY_META[w.family].swatch }}
              />
              <span className="font-serif text-sm text-charcoal/75">{w.label}</span>
              <span className="ml-auto font-mono text-[10px] text-charcoal/40">
                {FAMILY_META[w.family].label.toLowerCase()} · {w.count}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <TriggersCard echoes={echoes} />

      <Card tone="ink">
        <div className="flex items-center gap-2">
          <Moon size={14} strokeWidth={1.5} className="text-oatmeal/60" />
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-oatmeal/50">
            Moon report
          </p>
        </div>
        <p className="mt-4 font-serif text-lg leading-snug text-oatmeal">
          Let Aura read across all your pages for the patterns you cannot see from inside them.
        </p>
        {moon && moon.limit !== null && (
          <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.2em] text-oatmeal/45">
            {Math.max(moon.limit - moon.used, 0)} of {moon.limit} readings left this month
          </p>
        )}
        <Button
          variant="line"
          className="mt-5 border-oatmeal/30 text-oatmeal hover:border-oatmeal"
          onClick={() => {
            viewArchive()
            router.push('/')
          }}
        >
          Open the archive
        </Button>
        <Link
          href="/prep"
          className="mt-3 block font-mono text-[9px] uppercase tracking-[0.2em] text-oatmeal/50 hover:text-oatmeal"
        >
          Prepare for a therapy session →
        </Link>
      </Card>
    </div>
  )
}
