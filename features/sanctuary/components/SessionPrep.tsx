'use client'

import { useMemo, useState } from 'react'
import { Lock, Printer } from 'lucide-react'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import BackControl from '@/features/navigation/components/BackControl'
import { FAMILY_META } from '@/features/sanctuary/lib/color'
import { dayKey } from '@/features/sanctuary/lib/days'
import { buildSessionPrep, PREP_WEEKS } from '@/features/sanctuary/lib/sessionPrep'
import { useSanctuaryStore } from '@/features/sanctuary/store/useSanctuaryStore'

/**
 * A one-page summary to bring to a therapist or counsellor. Built on this
 * device; journal text appears only for entries ticked below.
 */
export default function SessionPrep() {
  const echoes = useRitualStore((s) => s.pastEchoes)
  const intentions = useSanctuaryStore((s) => s.intentions)
  const { can } = usePlan()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const [weeks, setWeeks] = useState<number>(4)
  const [selected, setSelected] = useState<string[]>([])
  const [questions, setQuestions] = useState('')
  const now = useMemo(() => new Date(), [])
  const prep = useMemo(
    () =>
      buildSessionPrep({
        echoes,
        intentions,
        weeks,
        selectedIds: selected,
        questions: questions.split('\n'),
        now,
      }),
    [echoes, intentions, weeks, selected, questions, now],
  )
  const unlocked = can('sessionPrep')
  const inRange = echoes
    .filter((e) => dayKey(e.createdAt) >= prep.from)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]))

  return (
    <div className="h-dvh overflow-y-auto print:h-auto print:overflow-visible print:bg-white">
      <div className="no-print sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-charcoal/[0.07] bg-oatmeal/90 px-5 py-4 pr-16 backdrop-blur sm:px-8">
        <BackControl href="/sanctuary?tab=insights" label="Sanctuary" className="-ml-3" />
        <div
          className="ml-auto flex rounded-full border border-charcoal/15 p-0.5"
          role="group"
          aria-label="Period"
        >
          {PREP_WEEKS.map((w) => (
            <button
              key={w}
              type="button"
              aria-pressed={weeks === w}
              onClick={() => setWeeks(w)}
              className={`rounded-full px-3 py-1 font-mono text-[10px] ${weeks === w ? 'bg-charcoal text-oatmeal' : 'text-charcoal/60'}`}
            >
              {w} weeks
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => (unlocked ? window.print() : showUpgrade('sessionPrep'))}
          className="inline-flex items-center gap-2 rounded-full bg-charcoal px-4 py-2 font-mono text-[10px] uppercase tracking-[0.2em] text-oatmeal"
        >
          {unlocked ? <Printer size={12} /> : <Lock size={12} />}
          {unlocked ? 'Print / PDF' : 'Unlock with Aura+'}
        </button>
      </div>

      <div className="mx-auto grid max-w-5xl gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[1fr_1.2fr] print:block print:p-0">
        <section className="no-print space-y-5">
          <div className="rounded-2xl border border-charcoal/10 bg-linen/50 p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-charcoal/45">
              Choose what to bring
            </p>
            <p className="mt-2 font-serif text-sm text-charcoal/65">
              Nothing leaves this device. Only the entries you tick are included, and only when you
              print or save.
            </p>
            <ul className="mt-4 max-h-80 space-y-1.5 overflow-y-auto pr-1">
              {inRange.map((e) => (
                <li key={e.id}>
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-1.5 hover:bg-oatmeal">
                    <input
                      type="checkbox"
                      checked={selected.includes(e.id)}
                      onChange={() => toggle(e.id)}
                      className="mt-1"
                      aria-label={`Include entry from ${dayKey(e.createdAt)}`}
                    />
                    <span className="min-w-0">
                      <span className="block font-mono text-[10px] text-charcoal/45">
                        {dayKey(e.createdAt)}
                      </span>
                      <span className="block truncate font-serif text-sm text-charcoal/80">
                        {e.originalText}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
              {!inRange.length && (
                <li className="font-serif text-sm text-charcoal/50">No entries in this period.</li>
              )}
            </ul>
          </div>
          <div className="rounded-2xl border border-charcoal/10 bg-linen/50 p-5">
            <label
              htmlFor="prep-questions"
              className="font-mono text-[10px] uppercase tracking-[0.3em] text-charcoal/45"
            >
              Questions I want to bring
            </label>
            <textarea
              id="prep-questions"
              value={questions}
              onChange={(e) => setQuestions(e.target.value)}
              rows={5}
              placeholder={'One per line, e.g.\nWhy do Sunday evenings feel so heavy?'}
              className="mt-3 w-full resize-none rounded-xl border border-charcoal/10 bg-oatmeal/70 p-3 font-serif text-sm text-charcoal outline-none focus:border-charcoal/30"
            />
          </div>
        </section>

        <article
          className={`relative rounded-3xl border border-charcoal/10 bg-white/80 p-7 print:border-0 print:p-0 ${unlocked ? '' : 'select-none'}`}
          data-prep-summary
        >
          <div className={unlocked ? '' : 'pointer-events-none blur-[3px]'}>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-charcoal/45">
              Session notes · AuraRecall
            </p>
            <h1 className="mt-2 font-serif text-3xl text-charcoal">
              {prep.from} → {prep.to}
            </h1>
            <p className="mt-1 font-serif text-sm text-charcoal/60">
              {prep.entries} journal entries over {prep.weeks} weeks
            </p>

            <h2 className="mt-6 font-mono text-[10px] uppercase tracking-[0.25em] text-charcoal/45">
              Moods
            </h2>
            <ul className="mt-2 space-y-1.5">
              {prep.families.map((f) => (
                <li
                  key={f.family}
                  className="flex items-center gap-3 font-serif text-sm text-charcoal/80"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ background: FAMILY_META[f.family].swatch }}
                  />
                  <span className="w-24">{FAMILY_META[f.family].label}</span>
                  <span className="font-mono text-[11px] text-charcoal/55">
                    {Math.round(f.share * 100)}%
                  </span>
                </li>
              ))}
            </ul>
            {prep.brightestDay && (
              <p className="mt-2 font-serif text-sm text-charcoal/65">
                Lightest weekday: {prep.brightestDay}
              </p>
            )}

            <h2 className="mt-6 font-mono text-[10px] uppercase tracking-[0.25em] text-charcoal/45">
              Patterns
            </h2>
            {prep.triggers.ready && (prep.triggers.hard.length || prep.triggers.light.length) ? (
              <p className="mt-2 font-serif text-sm text-charcoal/75">
                {prep.triggers.hard.length > 0 && (
                  <>
                    Harder days often mention{' '}
                    {prep.triggers.hard.map((t) => `“${t.term}”`).join(', ')}.{' '}
                  </>
                )}
                {prep.triggers.light.length > 0 && (
                  <>
                    Lighter days often mention{' '}
                    {prep.triggers.light.map((t) => `“${t.term}”`).join(', ')}.
                  </>
                )}
              </p>
            ) : (
              <p className="mt-2 font-serif text-sm text-charcoal/50">
                Not enough entries yet to see patterns.
              </p>
            )}

            <h2 className="mt-6 font-mono text-[10px] uppercase tracking-[0.25em] text-charcoal/45">
              Intentions
            </h2>
            <p className="mt-2 font-serif text-sm text-charcoal/75">
              {prep.intentions.total
                ? `${prep.intentions.kept} of ${prep.intentions.total} intentions kept (4+ days).`
                : 'No intentions in this period.'}
            </p>

            {prep.selected.length > 0 && (
              <>
                <h2 className="mt-6 font-mono text-[10px] uppercase tracking-[0.25em] text-charcoal/45">
                  Entries I chose to share
                </h2>
                <ul className="mt-2 space-y-3">
                  {prep.selected.map((e) => (
                    <li key={e.id}>
                      <p className="font-mono text-[10px] text-charcoal/45">
                        {e.date} · {FAMILY_META[e.mood].label}
                      </p>
                      <p className="font-serif text-sm leading-relaxed text-charcoal/85">
                        {e.text}
                      </p>
                    </li>
                  ))}
                </ul>
              </>
            )}

            {prep.questions.length > 0 && (
              <>
                <h2 className="mt-6 font-mono text-[10px] uppercase tracking-[0.25em] text-charcoal/45">
                  Questions I want to bring
                </h2>
                <ol className="mt-2 list-decimal space-y-1 pl-5 font-serif text-sm text-charcoal/85">
                  {prep.questions.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ol>
              </>
            )}
            <p className="mt-8 font-serif text-xs italic text-charcoal/45">
              Written in AuraRecall, a private journal. These notes are a starting point for
              conversation, not an assessment.
            </p>
          </div>
          {!unlocked && (
            <div className="no-print absolute inset-0 flex items-center justify-center">
              <button
                type="button"
                onClick={() => showUpgrade('sessionPrep')}
                className="inline-flex items-center gap-2 rounded-full bg-charcoal px-5 py-2.5 font-mono text-[10px] uppercase tracking-[0.22em] text-oatmeal shadow-lg"
              >
                <Lock size={11} /> Unlock Session Prep
              </button>
            </div>
          )}
        </article>
      </div>
    </div>
  )
}
