'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@clerk/nextjs'
import { Lock, Send } from 'lucide-react'
import type { PoolEcho } from '@/features/resonance/contracts'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'

type KindredEcho = PoolEcho & { similarity: number }
interface KindredResponse {
  hasBasis: boolean
  limit: number
  echoes: KindredEcho[]
}

export default function KindredSection() {
  const { isSignedIn } = useAuth()
  const { isPlus } = usePlan()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const [data, setData] = useState<KindredResponse | null>(null)
  const [draft, setDraft] = useState<{ id: string; text: string; sent?: boolean } | null>(null)

  useEffect(() => {
    if (!isSignedIn) return
    let cancelled = false
    fetch('/api/kindred', { cache: 'no-store' })
      .then((r) => (r.ok ? (r.json() as Promise<KindredResponse>) : null))
      .then((body) => !cancelled && setData(body))
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [isSignedIn, isPlus])

  async function send() {
    if (!draft?.text.trim()) return
    const response = await fetch('/api/whisper', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ echoId: draft.id, content: draft.text.trim() }),
    })
    if (response.ok) setDraft({ ...draft, sent: true })
  }

  if (!isSignedIn || !data) return null

  return (
    <section id="kindred" className="mx-auto max-w-2xl px-8 pt-12">
      <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-charcoal/40">
        Kindred echoes
      </p>
      <p className="mt-2 font-serif text-lg text-charcoal/75">
        {data.hasBasis
          ? 'Strangers whose words landed closest to your latest echo.'
          : 'Release an echo, and we will find the people who feel what you feel.'}
      </p>
      <div className="mt-6 flex flex-col gap-3">
        {data.echoes.map((echo) => (
          <div key={echo.id} className="rounded-2xl border border-charcoal/[0.08] bg-linen/45 p-5">
            <div className="flex items-center gap-3">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: echo.color }} />
              <span className="font-mono text-[9px] uppercase tracking-[0.25em] text-charcoal/45">
                {Math.round(echo.similarity * 100)}% resonance
              </span>
              <button
                type="button"
                onClick={() => setDraft(draft?.id === echo.id ? null : { id: echo.id, text: '' })}
                className="ml-auto font-mono text-[9px] uppercase tracking-[0.25em] text-charcoal/40 hover:text-charcoal"
              >
                Whisper
              </button>
            </div>
            <p className="mt-3 font-serif text-base italic leading-relaxed text-charcoal/80">
              {echo.insight}
            </p>
            {draft?.id === echo.id &&
              (draft.sent ? (
                <p className="mt-3 font-mono text-[10px] italic text-charcoal/45">Whisper sent.</p>
              ) : (
                <div className="mt-3 flex items-center gap-2">
                  <input
                    autoFocus
                    value={draft.text}
                    maxLength={2000}
                    onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && void send()}
                    placeholder="Say something kind…"
                    className="flex-1 border-b border-sage/40 bg-transparent py-1 font-serif text-sm text-charcoal outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void send()}
                    aria-label="Send whisper"
                    className="text-charcoal/50 hover:text-charcoal"
                  >
                    <Send size={13} strokeWidth={1.5} />
                  </button>
                </div>
              ))}
          </div>
        ))}
        {data.hasBasis && !isPlus && (
          <button
            type="button"
            onClick={() => showUpgrade('kindred')}
            className="flex items-center justify-center gap-2 rounded-2xl border border-dashed border-charcoal/20 p-5 font-mono text-[10px] uppercase tracking-[0.22em] text-charcoal/50 transition-colors hover:border-charcoal/50 hover:text-charcoal"
          >
            <Lock size={11} strokeWidth={1.75} />
            See {data.limit === 1 ? 'seven more' : 'more'} kindred souls with Aura+
          </button>
        )}
      </div>
    </section>
  )
}
