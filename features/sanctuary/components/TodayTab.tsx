'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Flame, Hourglass, Lock, RefreshCw, Waves } from 'lucide-react'
import type { EchoRecord } from '@/features/journal/contracts'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import PlusLock from '@/features/billing/components/PlusLock'
import { Button, Card, Eyebrow } from '@/features/sanctuary/components/ui'
import { FAMILY_META } from '@/features/sanctuary/lib/color'
import { capsuleState, timeUntil } from '@/features/sanctuary/lib/capsules'
import { addDays, dayKey, WEEKDAYS } from '@/features/sanctuary/lib/days'
import { forecastMood, MIN_FORECAST_ENTRIES } from '@/features/sanctuary/lib/forecast'
import { dailyPrompt, PROMPT_DECKS } from '@/features/sanctuary/lib/prompts'
import { buildMoodCalendar, computeStreak } from '@/features/sanctuary/lib/streak'
import { useSanctuaryStore } from '@/features/sanctuary/store/useSanctuaryStore'
import type { SanctuaryTab } from '@/features/sanctuary/components/SanctuaryPage'
import BreathingOrb from '@/features/calm/components/BreathingOrb'
import IntentionsCard from '@/features/sanctuary/components/IntentionsCard'
import LetItDrift from '@/features/calm/components/LetItDrift'
import LightJar from '@/features/calm/components/LightJar'

export default function TodayTab({
  echoes,
  onNavigate,
}: {
  echoes: EchoRecord[]
  onNavigate: (tab: SanctuaryTab) => void
}) {
  const router = useRouter()
  const startWithPrompt = useRitualStore((s) => s.startWithPrompt)
  const capsules = useSanctuaryStore((s) => s.capsules)
  const { can, limit } = usePlan()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const [offset, setOffset] = useState(0)
  const [deckId, setDeckId] = useState<string | undefined>()

  const today = useMemo(() => new Date(), [])
  const todayKey = dayKey(today)
  const premiumPrompts = can('premiumPrompts')
  const prompt = dailyPrompt(todayKey, { premiumUnlocked: premiumPrompts, deckId, offset })
  const streak = computeStreak(
    echoes.map((e) => e.createdAt),
    { today, graceTokens: limit('graceDays') ?? 0 },
  )
  const calendar = useMemo(() => buildMoodCalendar(echoes, { weeks: 17, today }), [echoes, today])
  const tomorrow = useMemo(() => addDays(today, 1), [today])
  const forecast = useMemo(() => forecastMood(echoes, tomorrow), [echoes, tomorrow])
  const nextCapsule = capsules
    .filter((c) => capsuleState(c, today) !== 'opened')
    .sort((a, b) => a.openAt.localeCompare(b.openAt))[0]
  const thisWeek = Array.from({ length: 7 }, (_, i) => addDays(today, i - today.getDay()))
  const activeDays = new Set(echoes.map((e) => dayKey(e.createdAt)))

  function write() {
    startWithPrompt({ id: prompt.id, text: prompt.text })
    router.push('/')
  }

  return (
    <div className="grid gap-4 md:grid-cols-6">
      {/* Prompt */}
      <Card className="md:col-span-4" tone="ink">
        <div className="flex items-center justify-between gap-3">
          <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-oatmeal/50">
            Today’s prompt · {prompt.deckName}
          </p>
          <button
            type="button"
            onClick={() => setOffset((o) => o + 1)}
            aria-label="Draw another prompt"
            className="rounded-full p-1.5 text-oatmeal/50 transition-colors hover:text-oatmeal"
          >
            <RefreshCw size={13} strokeWidth={1.5} />
          </button>
        </div>
        <p className="mt-5 min-h-[4.5rem] font-serif text-2xl leading-snug text-oatmeal sm:text-[1.7rem]">
          {prompt.text}
        </p>
        <div className="mt-6 flex flex-wrap gap-1.5">
          {PROMPT_DECKS.map((deck) => {
            const locked = deck.plus && !premiumPrompts
            const active = (deckId ?? null) === deck.id
            return (
              <button
                key={deck.id}
                type="button"
                onClick={() =>
                  locked ? showUpgrade('premiumPrompts') : setDeckId(active ? undefined : deck.id)
                }
                title={deck.tagline}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.18em] transition-colors ${
                  active
                    ? 'border-oatmeal bg-oatmeal text-charcoal'
                    : 'border-oatmeal/20 text-oatmeal/60 hover:border-oatmeal/50 hover:text-oatmeal'
                }`}
              >
                {locked && <Lock size={8} strokeWidth={2} />}
                {deck.name}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          onClick={write}
          className="mt-6 inline-flex items-center gap-2 rounded-full bg-oatmeal px-6 py-3 font-mono text-[10px] uppercase tracking-[0.25em] text-charcoal transition-transform hover:scale-[1.02]"
        >
          Write with this <ArrowRight size={12} strokeWidth={1.75} />
        </button>
      </Card>

      {/* Streak */}
      <Card className="md:col-span-2">
        <Eyebrow>Ritual streak</Eyebrow>
        <div className="mt-4 flex items-end gap-2">
          <span className="font-serif text-6xl leading-none text-charcoal">{streak.current}</span>
          <span className="mb-1.5 font-serif text-sm text-charcoal/55">
            day{streak.current === 1 ? '' : 's'}
          </span>
          <Flame
            size={18}
            strokeWidth={1.5}
            className={`mb-2 ml-auto ${streak.todayDone ? 'text-charcoal' : 'text-charcoal/20'}`}
          />
        </div>
        <div className="mt-5 flex justify-between gap-1">
          {thisWeek.map((date) => {
            const key = dayKey(date)
            const done = activeDays.has(key)
            return (
              <div key={key} className="flex flex-col items-center gap-1.5">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    done
                      ? 'bg-charcoal'
                      : key === dayKey(today)
                        ? 'ring-1 ring-charcoal/40'
                        : 'bg-charcoal/10'
                  }`}
                />
                <span className="font-mono text-[8px] uppercase text-charcoal/35">
                  {WEEKDAYS[date.getDay()][0]}
                </span>
              </div>
            )
          })}
        </div>
        <p className="mt-4 font-serif text-xs leading-relaxed text-charcoal/50">
          {streak.todayDone
            ? 'Today is held. See you tomorrow.'
            : streak.current > 0
              ? 'Write today to keep the thread unbroken.'
              : 'Every thread begins with one day.'}{' '}
          Longest: {streak.longest}.{streak.graceUsed > 0 && ` A grace day kept you going.`}
        </p>
        {!can('graceDays') && (
          <button
            type="button"
            onClick={() => showUpgrade('graceDays')}
            className="mt-3 font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/40 hover:text-charcoal"
          >
            Protect it with grace days →
          </button>
        )}
      </Card>

      <IntentionsCard />

      {/* Pause: breath and release */}
      <BreathingOrb />
      <LetItDrift />

      {/* Forecast */}
      <Card className="md:col-span-3">
        <Eyebrow>Inner forecast · {WEEKDAYS[tomorrow.getDay()]}</Eyebrow>
        <PlusLock
          feature="forecast"
          cta="See tomorrow’s weather"
          preview={
            <div className="mt-4">
              <p className="font-serif text-2xl text-charcoal">Sun through thin cloud</p>
              <p className="mt-2 font-serif text-sm text-charcoal/60">
                Thursdays usually open up for you.
              </p>
            </div>
          }
        >
          {forecast ? (
            <div className="mt-4 flex items-start gap-4">
              <div
                className="h-14 w-14 shrink-0 rounded-full shadow-inner"
                style={{
                  background: `radial-gradient(circle at 35% 30%, hsl(40, 40%, ${Math.min(forecast.brightness + 12, 95)}%), ${FAMILY_META[forecast.family].swatch})`,
                }}
              />
              <div>
                <p className="font-serif text-2xl text-charcoal">{forecast.sky}</p>
                <p className="mt-1 font-serif text-sm leading-relaxed text-charcoal/60">
                  {forecast.note}
                </p>
                <p className="mt-2 font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/35">
                  Leaning {FAMILY_META[forecast.family].label.toLowerCase()} ·{' '}
                  {Math.round(forecast.confidence * 100)}% confidence
                </p>
              </div>
            </div>
          ) : (
            <p className="mt-4 font-serif text-sm text-charcoal/55">
              The forecast needs {MIN_FORECAST_ENTRIES} entries to read your weather. You have{' '}
              {echoes.length}.
            </p>
          )}
        </PlusLock>
      </Card>

      {/* Capsule + kindred */}
      <Card className="flex flex-col gap-4 md:col-span-3">
        <button
          type="button"
          onClick={() => onNavigate('capsules')}
          className="flex items-start gap-3 text-left"
        >
          <Hourglass size={18} strokeWidth={1.5} className="mt-0.5 text-charcoal/50" />
          <div>
            <Eyebrow>Time capsule</Eyebrow>
            <p className="mt-1.5 font-serif text-base text-charcoal">
              {nextCapsule
                ? `“${nextCapsule.title}” ${timeUntil(nextCapsule.openAt, today)}`
                : 'Write a letter to a future you.'}
            </p>
          </div>
        </button>
        <div className="h-px bg-charcoal/[0.07]" />
        <Link href="/resonance#kindred" className="flex items-start gap-3">
          <Waves size={18} strokeWidth={1.5} className="mt-0.5 text-charcoal/50" />
          <div>
            <Eyebrow>Kindred echoes</Eyebrow>
            <p className="mt-1.5 font-serif text-base text-charcoal">
              Meet people who wrote what you felt.
            </p>
          </div>
        </Link>
      </Card>

      <LightJar echoes={echoes} onWrite={write} />

      {/* Mood calendar */}
      <Card className="md:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Eyebrow>Your colour calendar</Eyebrow>
          <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/35">
            {streak.activeDays} days written
          </p>
        </div>
        <div className="mt-4 overflow-x-auto pb-1">
          <div className="flex w-max gap-[3px]">
            {calendar.map((column, i) => (
              <div key={i} className="flex flex-col gap-[3px]">
                {column.map((cell) => (
                  <div
                    key={cell.key}
                    title={`${cell.key}${cell.count ? ` · ${cell.count} entr${cell.count === 1 ? 'y' : 'ies'}` : ''}`}
                    className={`h-3.5 w-3.5 rounded-[3px] sm:h-4 sm:w-4 ${
                      cell.isFuture ? 'opacity-0' : cell.color ? '' : 'bg-charcoal/[0.06]'
                    } ${cell.key === todayKey ? 'ring-1 ring-charcoal/50 ring-offset-1 ring-offset-linen' : ''}`}
                    style={cell.color ? { backgroundColor: cell.color } : undefined}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
        {echoes.length === 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <p className="font-serif text-sm text-charcoal/55">
              Each day you write becomes a colour here.
            </p>
            <Button variant="line" onClick={write}>
              Begin today
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
