'use client'

import { useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ChevronDown, Search } from 'lucide-react'
import type { EchoRecord } from '@/features/journal/contracts'
import PlusLock from '@/features/billing/components/PlusLock'
import SafeHarborNote from '@/features/sanctuary/components/SafeHarborNote'
import { librarySearchResponseSchema } from '@/features/sanctuary/contracts'
import { Card, Eyebrow } from '@/features/sanctuary/components/ui'
import {
  findEntry,
  LIBRARY,
  TAG_LABELS,
  type LibraryEntry,
  type LibraryTag,
} from '@/features/sanctuary/library/catalog'
import { crisisSearch, localLibrarySearch, picksFor } from '@/features/sanctuary/library/picks'

type Status = 'idle' | 'searching' | 'semantic' | 'local'

export default function LibraryTab({ echoes }: { echoes: EchoRecord[] }) {
  const params = useSearchParams()
  const [query, setQuery] = useState('')
  const [tag, setTag] = useState<LibraryTag | null>(null)
  const [openSlug, setOpenSlug] = useState<string | null>(params.get('entry'))
  const [ranked, setRanked] = useState<LibraryEntry[] | null>(null)
  const [status, setStatus] = useState<Status>('idle')
  const [safety, setSafety] = useState(false)
  const picks = useMemo(() => picksFor(echoes), [echoes])

  async function search(event: React.FormEvent) {
    event.preventDefault()
    const q = query.trim()
    if (!q) {
      setRanked(null)
      setSafety(false)
      setStatus('idle')
      return
    }
    // Crisis language: human help first, decided here, so these words are never sent.
    const crisis = crisisSearch(q)
    setSafety(Boolean(crisis))
    if (crisis) {
      setRanked(crisis)
      setOpenSlug(crisis[0]?.slug ?? null)
      setStatus('idle')
      return
    }
    setStatus('searching')
    try {
      const response = await fetch(`/api/library/search?q=${encodeURIComponent(q)}`)
      if (!response.ok) throw new Error(String(response.status))
      const { results, safety: flagged } = librarySearchResponseSchema.parse(await response.json())
      const entries = results
        .map((r) => findEntry(r.slug))
        .filter((e): e is LibraryEntry => Boolean(e))
      setRanked(entries)
      setSafety(flagged)
      setStatus('semantic')
    } catch {
      // Signed out or offline: the instant local filter still works.
      setRanked(localLibrarySearch(q))
      setStatus('local')
    }
  }

  // A kind filter never hides the help entry after a crisis search.
  const shown = (ranked ?? LIBRARY).filter((e) => safety || !tag || e.tags.includes(tag))
  const tags = Object.keys(TAG_LABELS) as LibraryTag[]

  return (
    <div className="grid gap-4">
      <Card>
        <Eyebrow>Coping library</Eyebrow>
        <p className="mt-2 font-serif text-sm text-charcoal/65">
          Short, widely taught techniques for everyday stress and low moods. Each one names the
          public guidance it follows. This is self-help, not therapy.
        </p>
        <form onSubmit={search} className="mt-4 flex gap-2">
          <label className="relative flex-1">
            <Search
              size={14}
              className="absolute left-3 top-3 text-charcoal/40"
              aria-hidden="true"
            />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="What is it like right now? e.g. can't switch off at night"
              aria-label="Search the library"
              maxLength={200}
              className="w-full rounded-full border border-charcoal/15 bg-oatmeal/70 py-2.5 pl-9 pr-4 font-serif text-sm text-charcoal outline-none focus:border-charcoal/40"
            />
          </label>
          <button
            type="submit"
            className="rounded-full bg-charcoal px-5 font-mono text-[10px] uppercase tracking-[0.2em] text-oatmeal"
          >
            {status === 'searching' ? 'Looking…' : 'Find'}
          </button>
        </form>
        {status === 'local' && (
          <p className="mt-2 font-mono text-[10px] text-charcoal/45">
            Showing simple matches. Sign in for search that understands what you mean.
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by kind">
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={tag === t}
              onClick={() => setTag(tag === t ? null : t)}
              className={`rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] transition-colors ${
                tag === t
                  ? 'border-charcoal bg-charcoal text-oatmeal'
                  : 'border-charcoal/15 text-charcoal/60 hover:border-charcoal/40'
              }`}
            >
              {TAG_LABELS[t]}
            </button>
          ))}
        </div>
      </Card>

      {safety && <SafeHarborNote onDismiss={() => setSafety(false)} />}

      {!ranked && !tag && (
        <Card>
          <Eyebrow>Picked for your week</Eyebrow>
          <PlusLock feature="libraryPicks" cta="See picks for your week">
            <div className="mt-4 grid gap-2 sm:grid-cols-3">
              {picks.map((p) => (
                <button
                  key={p.slug}
                  type="button"
                  onClick={() => setOpenSlug(p.slug)}
                  className="rounded-xl border border-charcoal/10 bg-oatmeal/60 px-4 py-3 text-left transition-colors hover:border-charcoal/30"
                >
                  <span className="block font-serif text-base text-charcoal">{p.title}</span>
                  <span className="mt-1 block font-mono text-[9px] uppercase tracking-[0.18em] text-charcoal/45">
                    {p.minutes} min · {TAG_LABELS[p.tags[0]]}
                  </span>
                </button>
              ))}
            </div>
          </PlusLock>
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {shown.map((entry) => (
          <EntryCard
            key={entry.slug}
            entry={entry}
            open={openSlug === entry.slug}
            onToggle={() => setOpenSlug(openSlug === entry.slug ? null : entry.slug)}
          />
        ))}
        {!shown.length && (
          <p className="font-serif text-sm text-charcoal/55">
            Nothing matched. Try other words, or browse by kind.
          </p>
        )}
      </div>
    </div>
  )
}

function EntryCard({
  entry,
  open,
  onToggle,
}: {
  entry: LibraryEntry
  open: boolean
  onToggle: () => void
}) {
  return (
    <section
      id={`library-${entry.slug}`}
      className="rounded-2xl border border-charcoal/[0.08] bg-linen/50 p-5 backdrop-blur-md"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-start justify-between gap-3 text-left"
      >
        <span>
          <span className="block font-serif text-lg text-charcoal">{entry.title}</span>
          <span className="mt-1 block font-serif text-sm text-charcoal/60">{entry.summary}</span>
        </span>
        <ChevronDown
          size={16}
          className={`mt-1 shrink-0 text-charcoal/40 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <p className="mt-3 font-mono text-[9px] uppercase tracking-[0.18em] text-charcoal/40">
        {entry.minutes} min · {entry.tags.map((t) => TAG_LABELS[t]).join(' · ')}
      </p>
      {open && (
        <div className="mt-4 border-t border-charcoal/[0.08] pt-4">
          <p className="font-serif text-sm italic text-charcoal/65">{entry.whenToUse}</p>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 font-serif text-sm text-charcoal/80">
            {entry.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <a
            href={entry.source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 inline-block font-mono text-[10px] text-charcoal/50 underline-offset-4 hover:underline"
          >
            Based on guidance from {entry.source.name}
          </a>
        </div>
      )}
    </section>
  )
}
