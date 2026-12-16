'use client'

import { useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { useClerk } from '@clerk/nextjs'
import { ArrowUp, Sparkles } from 'lucide-react'
import type { EchoRecord } from '@/features/journal/contracts'
import { handleQuotaResponse, usePlan } from '@/features/billing/usePlan'
import { companionResponseSchema, COMPANION_MAX_EXCERPTS } from '@/features/sanctuary/contracts'
import { Card, Eyebrow } from '@/features/sanctuary/components/ui'
import { dayKey } from '@/features/sanctuary/lib/days'
import { searchEntries } from '@/features/sanctuary/lib/retrieval'

interface Turn {
  role: 'you' | 'aura'
  text: string
  dates?: string[]
}

const SUGGESTIONS = [
  'What has been weighing on me lately?',
  'When do I feel most at peace?',
  'What do I keep coming back to?',
  'How have I changed this month?',
]

export default function CompanionTab({ echoes }: { echoes: EchoRecord[] }) {
  const { isSignedIn, usage, refresh } = usePlan()
  const { openSignIn } = useClerk()
  const [question, setQuestion] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [pending, setPending] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const quota = usage('askArchive')
  const remaining = quota && quota.limit !== null ? Math.max(quota.limit - quota.used, 0) : null

  async function ask(text: string) {
    const q = text.trim()
    if (q.length < 3 || pending) return
    if (!isSignedIn) return openSignIn()

    setTurns((t) => [...t, { role: 'you', text: q }])
    setQuestion('')
    setPending(true)
    try {
      const excerpts = searchEntries(echoes, q, COMPANION_MAX_EXCERPTS).map((e) => ({
        date: dayKey(e.createdAt),
        text: e.originalText.slice(0, 1200),
        insight: e.insight.slice(0, 500) || undefined,
      }))
      const response = await fetch('/api/companion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: q.slice(0, 500), excerpts }),
      })
      if (await handleQuotaResponse(response)) {
        setTurns((t) => [
          ...t,
          {
            role: 'aura',
            text: 'I would love to keep listening. Aura+ keeps this conversation open.',
          },
        ])
        return
      }
      const parsed = companionResponseSchema.safeParse(await response.json().catch(() => null))
      setTurns((t) => [
        ...t,
        parsed.success && response.ok
          ? { role: 'aura', text: parsed.data.answer, dates: parsed.data.citedDates }
          : { role: 'aura', text: 'I lost the thread for a moment. Ask me again?' },
      ])
      void refresh()
    } finally {
      setPending(false)
      requestAnimationFrame(() =>
        endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }),
      )
    }
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Card>
        <div className="flex items-center gap-2">
          <Sparkles size={14} strokeWidth={1.5} className="text-charcoal/50" />
          <Eyebrow>Ask your archive</Eyebrow>
        </div>
        <p className="mt-3 font-serif text-lg leading-snug text-charcoal">
          Aura reads only the pages that matter to your question, then answers like someone who has
          been listening all along.
        </p>
        <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.18em] text-charcoal/40">
          Pages are matched on your device · only {COMPANION_MAX_EXCERPTS} excerpts are shared ·
          nothing is stored
        </p>
      </Card>

      <div className="flex min-h-[12rem] flex-col gap-3" aria-live="polite">
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void ask(s)}
                disabled={echoes.length === 0}
                className="rounded-full border border-charcoal/15 px-4 py-2 text-left font-serif text-sm text-charcoal/70 transition-colors hover:border-charcoal/40 hover:text-charcoal disabled:opacity-40"
              >
                {s}
              </button>
            ))}
            {echoes.length === 0 && (
              <p className="w-full font-serif text-sm text-charcoal/50">
                Write your first entry, and Aura will have something to hold.
              </p>
            )}
          </div>
        )}
        {turns.map((turn, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={turn.role === 'you' ? 'ml-auto max-w-[85%]' : 'mr-auto max-w-[92%]'}
          >
            <div
              className={`rounded-2xl px-4 py-3 font-serif text-[15px] leading-relaxed ${
                turn.role === 'you'
                  ? 'bg-charcoal text-oatmeal'
                  : 'border border-charcoal/10 bg-linen/50 text-charcoal'
              }`}
            >
              {turn.text}
            </div>
            {turn.dates && turn.dates.length > 0 && (
              <p className="mt-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-charcoal/40">
                From {turn.dates.join(' · ')}
              </p>
            )}
          </motion.div>
        ))}
        {pending && (
          <motion.p
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            className="font-serif text-sm italic text-charcoal/50"
          >
            Aura is reading your pages…
          </motion.p>
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault()
          void ask(question)
        }}
        className="sticky bottom-4 flex items-center gap-2 rounded-full border border-charcoal/15 bg-oatmeal/95 p-1.5 pl-5 shadow-lg backdrop-blur"
      >
        <input
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          maxLength={500}
          placeholder={echoes.length ? 'Ask about your days…' : 'Write an entry first'}
          disabled={echoes.length === 0}
          className="min-w-0 flex-1 bg-transparent font-serif text-base text-charcoal outline-none placeholder:text-charcoal/35"
        />
        {remaining !== null && (
          <span className="hidden font-mono text-[9px] uppercase tracking-wider text-charcoal/40 sm:inline">
            {remaining} left
          </span>
        )}
        <button
          type="submit"
          aria-label="Ask"
          disabled={pending || question.trim().length < 3}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-charcoal text-oatmeal transition-opacity disabled:opacity-30"
        >
          <ArrowUp size={15} strokeWidth={1.75} />
        </button>
      </form>
    </div>
  )
}
