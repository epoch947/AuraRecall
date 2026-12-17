'use client'

import { useState } from 'react'
import { Check, Plus, X } from 'lucide-react'
import { Card, Eyebrow } from '@/features/sanctuary/components/ui'
import { MAX_PER_WEEK, weekSummary } from '@/features/sanctuary/lib/intentions'
import { useSanctuaryStore } from '@/features/sanctuary/store/useSanctuaryStore'

/** Up to three small intentions a week, with a one-tap daily check-in. */
export default function IntentionsCard() {
  const intentions = useSanctuaryStore((s) => s.intentions)
  const { addIntention, checkInIntention, uncheckIntention, removeIntention } = useSanctuaryStore()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const summary = weekSummary(intentions, new Date())

  return (
    <Card className="md:col-span-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <Eyebrow>This week’s intentions</Eyebrow>
        {summary.keptStreak > 0 && (
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/45">
            {summary.keptStreak} week{summary.keptStreak === 1 ? '' : 's'} kept in a row
          </p>
        )}
      </div>
      {summary.items.length === 0 && (
        <p className="mt-3 font-serif text-sm text-charcoal/60">
          Choose one small thing you want to come back to this week. Tap it each day you do it.
        </p>
      )}
      <ul className="mt-3 grid gap-2">
        {summary.items.map((item) => (
          <li
            key={item.id}
            className="flex items-center gap-3 rounded-xl border border-charcoal/10 bg-oatmeal/60 px-3 py-2.5"
          >
            <button
              type="button"
              aria-pressed={item.doneToday}
              aria-label={
                item.doneToday ? `Undo today for ${item.text}` : `Done today: ${item.text}`
              }
              onClick={() =>
                item.doneToday ? uncheckIntention(item.id) : checkInIntention(item.id)
              }
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border transition-colors ${
                item.doneToday
                  ? 'border-charcoal bg-charcoal text-oatmeal'
                  : 'border-charcoal/25 text-transparent hover:border-charcoal/50'
              }`}
            >
              <Check size={13} />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-serif text-[15px] text-charcoal">{item.text}</p>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-charcoal/[0.08]">
                <div
                  className="h-full rounded-full bg-charcoal/60 transition-all"
                  style={{ width: `${Math.round(item.completion * 100)}%` }}
                />
              </div>
            </div>
            <span className="font-mono text-[10px] text-charcoal/45">{item.checked}/7</span>
            <button
              type="button"
              aria-label={`Remove ${item.text}`}
              onClick={() => removeIntention(item.id)}
              className="text-charcoal/30 hover:text-charcoal/70"
            >
              <X size={13} />
            </button>
          </li>
        ))}
      </ul>
      {summary.items.length < MAX_PER_WEEK && (
        <form
          className="mt-3 flex gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            const problem = addIntention(text, 'self')
            setError(problem)
            if (!problem) setText('')
          }}
        >
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={120}
            aria-label="New intention"
            placeholder="e.g. Walk after lunch"
            className="min-w-0 flex-1 rounded-full border border-charcoal/15 bg-oatmeal/70 px-4 py-2 font-serif text-sm text-charcoal outline-none focus:border-charcoal/40"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-full bg-charcoal px-4 font-mono text-[10px] uppercase tracking-[0.2em] text-oatmeal"
          >
            <Plus size={12} /> Add
          </button>
        </form>
      )}
      {error && <p className="mt-2 font-serif text-xs text-charcoal/60">{error}</p>}
    </Card>
  )
}
