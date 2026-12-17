'use client'

import { Fragment, useRef, useState } from 'react'
import Link from 'next/link'
import { motion } from 'framer-motion'
import { useClerk } from '@clerk/nextjs'
import { ArrowUp, Check, Sparkles, X } from 'lucide-react'
import type { EchoRecord } from '@/features/journal/contracts'
import { handleQuotaResponse, usePlan } from '@/features/billing/usePlan'
import {
  coachResponseSchema,
  TOOL_LABELS,
  type CoachAnswer,
  type CoachMessage,
  type ToolName,
} from '@/features/sanctuary/coach/contract'
import { runClientTool } from '@/features/sanctuary/coach/tools'
import SafeHarborNote from '@/features/sanctuary/components/SafeHarborNote'
import { Card, Eyebrow } from '@/features/sanctuary/components/ui'
import { findEntry } from '@/features/sanctuary/library/catalog'
import { useSanctuaryStore } from '@/features/sanctuary/store/useSanctuaryStore'

type Item =
  | { kind: 'you'; text: string }
  | { kind: 'tool'; label: string }
  | { kind: 'answer'; answer: CoachAnswer; safety: boolean }
  | {
      kind: 'proposal'
      text: string
      status: 'open' | 'kept' | 'declined' | 'error'
      note?: string
    }
  | { kind: 'note'; text: string }

const SUGGESTIONS = [
  'Why do some weeks feel heavier than others?',
  'What tends to help me on hard days?',
  'Help me choose one intention for this week',
  'What keeps me up at night?',
]

/** Client-tool round trips per question; the server enforces the same ceiling. */
const MAX_ROUNDS = 4

/** Turns [YYYY-MM-DD] and [library:slug] markers into readable, tappable chips. */
function AnswerText({ text }: { text: string }) {
  const parts = text.split(/(\[library:[a-z0-9-]+\]|\[\d{4}-\d{2}-\d{2}\])/g)
  return (
    <>
      {parts.map((part, i) => {
        const library = part.match(/^\[library:([a-z0-9-]+)\]$/)
        if (library) {
          const entry = findEntry(library[1])
          return (
            <Link
              key={i}
              href={`/sanctuary?tab=library&entry=${library[1]}`}
              className="mx-0.5 inline-block rounded-full bg-charcoal/[0.07] px-2 py-0.5 font-mono text-[10px] text-charcoal/70 hover:bg-charcoal/15"
            >
              {entry?.title ?? library[1]}
            </Link>
          )
        }
        const date = part.match(/^\[(\d{4}-\d{2}-\d{2})\]$/)
        if (date) {
          return (
            <span
              key={i}
              className="mx-0.5 inline-block rounded-full border border-charcoal/15 px-2 py-0.5 font-mono text-[10px] text-charcoal/60"
            >
              {date[1]}
            </span>
          )
        }
        return <Fragment key={i}>{part}</Fragment>
      })}
    </>
  )
}

export default function CoachTab({ echoes }: { echoes: EchoRecord[] }) {
  const { isSignedIn, usage, refresh } = usePlan()
  const { openSignIn } = useClerk()
  const addIntention = useSanctuaryStore((s) => s.addIntention)
  const [question, setQuestion] = useState('')
  const [history, setHistory] = useState<CoachMessage[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [busy, setBusy] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const quota = usage('askArchive')
  const remaining = quota && quota.limit !== null ? Math.max(quota.limit - quota.used, 0) : null
  const push = (item: Item) => setItems((list) => [...list, item])

  async function ask(text: string) {
    const q = text.trim()
    if (q.length < 3 || busy) return
    if (!isSignedIn) return openSignIn()

    push({ kind: 'you', text: q })
    setQuestion('')
    setBusy(true)
    let conversation: CoachMessage[] = [...history, { role: 'user', content: q.slice(0, 1000) }]
    let continuation: string | undefined
    try {
      for (let round = 0; round <= MAX_ROUNDS; round++) {
        const response = await fetch('/api/coach', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ messages: conversation.slice(-40), continuation }),
        })
        if (await handleQuotaResponse(response)) {
          push({
            kind: 'note',
            text: 'I would love to keep listening. Aura+ keeps this conversation open.',
          })
          return
        }
        const parsed = coachResponseSchema.safeParse(await response.json().catch(() => null))
        if (!response.ok || !parsed.success) {
          push({ kind: 'note', text: 'I lost the thread for a moment. Ask me again?' })
          return
        }
        const data = parsed.data
        conversation = [...conversation, ...data.messages]
        for (const m of data.messages) {
          if (m.role === 'assistant')
            for (const call of m.toolCalls)
              push({ kind: 'tool', label: TOOL_LABELS[call.name as ToolName] ?? call.name })
        }
        if (!data.pending.length) {
          if (data.answer) push({ kind: 'answer', answer: data.answer, safety: data.safety })
          break
        }
        // Run the coach's journal tools here, on this device; only their small results go back.
        for (const call of data.pending) {
          const outcome = runClientTool(call, { echoes, now: new Date() })
          if (outcome.proposal)
            push({ kind: 'proposal', text: outcome.proposal.text, status: 'open' })
          conversation = [
            ...conversation,
            { role: 'tool', toolCallId: call.id, name: call.name, content: outcome.content },
          ]
        }
        continuation = data.continuation ?? undefined
      }
      setHistory(conversation)
      void refresh()
    } finally {
      setBusy(false)
      requestAnimationFrame(() =>
        endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }),
      )
    }
  }

  function decide(index: number, keep: boolean) {
    setItems((list) =>
      list.map((item, i) => {
        if (i !== index || item.kind !== 'proposal') return item
        if (!keep) return { ...item, status: 'declined' }
        const error = addIntention(item.text, 'coach')
        return error ? { ...item, status: 'error', note: error } : { ...item, status: 'kept' }
      }),
    )
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <Card>
        <div className="flex items-center gap-2">
          <Sparkles size={14} strokeWidth={1.5} className="text-charcoal/50" />
          <Eyebrow>Reflective coach</Eyebrow>
        </div>
        <p className="mt-3 font-serif text-lg leading-snug text-charcoal">
          Aura looks through your pages and a library of trusted techniques, then answers like
          someone who has been listening all along.
        </p>
        <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.18em] text-charcoal/40">
          Your journal is searched on this device · only short excerpts and summaries are shared ·
          not therapy
        </p>
      </Card>

      <div className="flex min-h-[12rem] flex-col gap-3" aria-live="polite">
        {items.length === 0 && (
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
        {items.map((item, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className={item.kind === 'you' ? 'ml-auto max-w-[85%]' : 'mr-auto max-w-[92%]'}
          >
            {item.kind === 'you' && (
              <div className="rounded-2xl bg-charcoal px-4 py-3 font-serif text-[15px] leading-relaxed text-oatmeal">
                {item.text}
              </div>
            )}
            {item.kind === 'tool' && (
              <p
                className="font-mono text-[9px] uppercase tracking-[0.18em] text-charcoal/40"
                data-coach-tool
              >
                · {item.label}
              </p>
            )}
            {item.kind === 'note' && (
              <div className="rounded-2xl border border-charcoal/10 bg-linen/50 px-4 py-3 font-serif text-[15px] text-charcoal">
                {item.text}
              </div>
            )}
            {item.kind === 'answer' && (
              <div
                className="rounded-2xl border border-charcoal/10 bg-linen/50 px-4 py-3 font-serif text-[15px] leading-relaxed text-charcoal"
                data-coach-answer
              >
                <AnswerText text={item.answer.text} />
                {item.safety && (
                  <div className="mt-3">
                    <SafeHarborNote
                      onDismiss={() =>
                        setItems((list) =>
                          list.map((it, j) =>
                            j === i && it.kind === 'answer' ? { ...it, safety: false } : it,
                          ),
                        )
                      }
                    />
                  </div>
                )}
              </div>
            )}
            {item.kind === 'proposal' && (
              <div
                className="rounded-2xl border border-dashed border-charcoal/25 px-4 py-3"
                data-coach-proposal
              >
                <p className="font-mono text-[9px] uppercase tracking-[0.18em] text-charcoal/45">
                  An intention for this week?
                </p>
                <p className="mt-1 font-serif text-base text-charcoal">{item.text}</p>
                {item.status === 'open' ? (
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={() => decide(i, true)}
                      className="inline-flex items-center gap-1 rounded-full bg-charcoal px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-oatmeal"
                    >
                      <Check size={11} /> Keep it
                    </button>
                    <button
                      type="button"
                      onClick={() => decide(i, false)}
                      className="inline-flex items-center gap-1 rounded-full border border-charcoal/20 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.18em] text-charcoal/60"
                    >
                      <X size={11} /> Not now
                    </button>
                  </div>
                ) : (
                  <p className="mt-2 font-mono text-[10px] text-charcoal/50">
                    {item.status === 'kept'
                      ? 'Added to this week’s intentions.'
                      : item.status === 'declined'
                        ? 'Left aside.'
                        : item.note}
                  </p>
                )}
              </div>
            )}
          </motion.div>
        ))}
        {busy && (
          <motion.p
            animate={{ opacity: [0.3, 1, 0.3] }}
            transition={{ duration: 1.8, repeat: Infinity }}
            className="font-serif text-sm italic text-charcoal/50"
          >
            Aura is thinking it through…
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
          maxLength={1000}
          aria-label="Ask the coach"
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
          disabled={busy || question.trim().length < 3}
          className="flex h-9 w-9 items-center justify-center rounded-full bg-charcoal text-oatmeal transition-opacity disabled:opacity-30"
        >
          <ArrowUp size={15} strokeWidth={1.75} />
        </button>
      </form>
    </div>
  )
}
