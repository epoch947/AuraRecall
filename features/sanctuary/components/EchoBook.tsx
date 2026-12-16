'use client'

import { useMemo, useState } from 'react'
import { Printer } from 'lucide-react'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import BackControl from '@/features/navigation/components/BackControl'
import { FAMILY_META } from '@/features/sanctuary/lib/color'
import { computeInsights } from '@/features/sanctuary/lib/insights'

const PREVIEW_PAGES = 3

export default function EchoBook() {
  const echoes = useRitualStore((s) => s.pastEchoes)
  const { can } = usePlan()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const years = useMemo(
    () =>
      [...new Set(echoes.map((e) => new Date(e.createdAt).getFullYear()))].sort((a, b) => b - a),
    [echoes],
  )
  const [year, setYear] = useState<number | null>(null)
  const activeYear = year ?? years[0] ?? new Date().getFullYear()
  const pages = useMemo(
    () =>
      echoes
        .filter((e) => new Date(e.createdAt).getFullYear() === activeYear)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [echoes, activeYear],
  )
  const insights = useMemo(() => computeInsights(pages), [pages])
  const unlocked = can('echoBook')
  const visible = unlocked ? pages : pages.slice(0, PREVIEW_PAGES)

  return (
    <div className="h-dvh overflow-y-auto bg-oatmeal print:h-auto print:overflow-visible print:bg-white">
      <div className="no-print sticky top-0 z-20 flex items-center gap-3 border-b border-charcoal/[0.07] bg-oatmeal/90 px-5 py-4 pr-16 backdrop-blur sm:px-8">
        <BackControl href="/sanctuary?tab=keep" label="Sanctuary" className="-ml-3" />
        <select
          value={activeYear}
          onChange={(e) => setYear(Number(e.target.value))}
          className="ml-auto rounded-full border border-charcoal/15 bg-transparent px-3 py-1.5 font-mono text-[11px] text-charcoal"
        >
          {(years.length ? years : [activeYear]).map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => (unlocked ? window.print() : showUpgrade('echoBook'))}
          className="inline-flex items-center gap-2 rounded-full bg-charcoal px-4 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-oatmeal"
        >
          <Printer size={12} strokeWidth={1.75} />
          {unlocked ? 'Print / PDF' : 'Unlock'}
        </button>
      </div>

      <article className="mx-auto max-w-3xl px-6 py-12 print:max-w-none print:p-0">
        <section className="flex min-h-[70vh] flex-col items-center justify-center text-center print:min-h-screen print:break-after-page">
          <p className="font-mono text-[10px] uppercase tracking-[0.4em] text-charcoal/40">
            AuraRecall
          </p>
          <h1 className="mt-6 font-serif text-6xl tracking-wide text-charcoal">{activeYear}</h1>
          <p className="mt-4 font-serif text-lg italic text-charcoal/60">A year of inner weather</p>
          <div className="mt-10 flex max-w-md flex-wrap justify-center gap-[3px]">
            {pages.map((e) => (
              <span
                key={e.id}
                className="h-3 w-3 rounded-sm"
                style={{ backgroundColor: e.semanticColor }}
              />
            ))}
          </div>
          {insights.dominant && (
            <p className="mt-8 font-serif text-sm text-charcoal/55">
              {pages.length} pages · mostly {FAMILY_META[insights.dominant].label.toLowerCase()}
              {insights.brightestDay && ` · brightest on ${insights.brightestDay}s`}
            </p>
          )}
        </section>

        {visible.map((echo) => (
          <section
            key={echo.id}
            className="border-t border-charcoal/[0.08] py-12 print:break-inside-avoid print:border-0 print:py-8"
          >
            <div className="flex items-center gap-3">
              <span
                className="h-6 w-6 rounded-full"
                style={{ backgroundColor: echo.semanticColor }}
              />
              <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-charcoal/45">
                {new Date(echo.createdAt).toLocaleDateString('en-GB', {
                  weekday: 'long',
                  day: 'numeric',
                  month: 'long',
                })}
                {' · '}
                {echo.weather}
              </p>
            </div>
            {echo.imageUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={echo.imageUrl}
                alt=""
                className="mt-6 aspect-[3/2] w-full rounded-xl object-cover"
              />
            )}
            <p className="mt-6 whitespace-pre-wrap font-serif text-lg leading-relaxed text-charcoal/85">
              {echo.originalText}
            </p>
            <p className="mt-5 border-l-2 border-sage pl-4 font-serif text-base italic text-charcoal/60">
              {echo.insight}
            </p>
          </section>
        ))}

        {!unlocked && pages.length > PREVIEW_PAGES && (
          <div className="no-print rounded-2xl bg-charcoal p-8 text-center text-oatmeal">
            <p className="font-serif text-xl">
              {pages.length - PREVIEW_PAGES} more pages are waiting.
            </p>
            <p className="mt-2 font-serif text-sm text-oatmeal/60">
              Aura+ binds your whole year into a book you can print and keep.
            </p>
            <button
              type="button"
              onClick={() => showUpgrade('echoBook')}
              className="mt-5 rounded-full bg-oatmeal px-6 py-3 font-mono text-[10px] uppercase tracking-[0.25em] text-charcoal"
            >
              Bind my book
            </button>
          </div>
        )}
        {pages.length === 0 && (
          <p className="text-center font-serif text-charcoal/50">No pages for {activeYear} yet.</p>
        )}
      </article>
    </div>
  )
}
