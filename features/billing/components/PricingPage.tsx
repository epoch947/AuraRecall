'use client'

import { useState } from 'react'
import { Check, Minus } from 'lucide-react'
import { PLUS_BENEFITS, useCheckout } from '@/features/billing/components/UpgradeSheet'
import { PLAN_CATALOG, PRICING, type BillingInterval, type Feature } from '@/features/billing/plans'
import { usePlan } from '@/features/billing/usePlan'
import BackControl from '@/features/navigation/components/BackControl'
import { PlusPill } from '@/features/sanctuary/components/ui'

const ROWS: { feature: Feature; label: string }[] = [
  { feature: 'reflection', label: 'Daily ritual & reflective question' },
  { feature: 'visualEcho', label: 'Visual echoes (AI imagery)' },
  { feature: 'moonReport', label: 'Moon report pattern readings' },
  { feature: 'askArchive', label: 'Ask your archive' },
  { feature: 'forecast', label: 'Inner forecast' },
  { feature: 'voice', label: 'Voice journaling' },
  { feature: 'vaultBackup', label: 'Encrypted cloud vault' },
  { feature: 'echoBook', label: 'Echo Book' },
  { feature: 'premiumPrompts', label: 'Premium prompt decks' },
  { feature: 'themes', label: 'Sanctuary themes' },
  { feature: 'capsules', label: 'Time capsules' },
  { feature: 'graceDays', label: 'Streak grace days' },
  { feature: 'kindred', label: 'Kindred echoes' },
]

const PERIOD = { day: '/ day', week: '/ week', month: '/ month', lifetime: '' } as const

function cell(feature: Feature, plan: 'FREE' | 'PLUS') {
  const { limit, period } = PLAN_CATALOG[plan][feature]
  if (limit === 0)
    return <Minus size={14} className="mx-auto text-charcoal/25" aria-label="Not included" />
  if (limit === null)
    return <Check size={15} className="mx-auto text-charcoal" aria-label="Unlimited" />
  const lifetimeLabel =
    feature === 'askArchive' ? ' to try' : feature === 'capsules' ? ' sealed' : ''
  return (
    <span className="font-mono text-[11px] text-charcoal/70">
      {limit} {PERIOD[period]}
      {lifetimeLabel}
    </span>
  )
}

export default function PricingPage() {
  const [interval, setInterval] = useState<BillingInterval>('year')
  const { isPlus } = usePlan()
  const { checkout, pending, message, billingOff } = useCheckout()

  return (
    <div className="h-dvh overflow-y-auto bg-oatmeal">
      <div className="mx-auto max-w-5xl px-5 pb-24 pt-5 sm:px-8">
        <BackControl href="/sanctuary" label="Sanctuary" className="-ml-3" />

        <header className="mx-auto mt-10 max-w-2xl text-center">
          <PlusPill />
          <h1 className="mt-5 font-serif text-4xl leading-tight tracking-wide text-charcoal sm:text-5xl">
            Writing is always free.
            <br />
            <span className="italic text-charcoal/60">Understanding goes deeper.</span>
          </h1>
          <p className="mt-5 font-serif text-base text-charcoal/60">
            Aura+ turns your pages into images, answers, forecasts and a book you can hold — and
            keeps them encrypted, everywhere.
          </p>
        </header>

        <div className="mx-auto mt-12 grid max-w-3xl gap-4 md:grid-cols-2">
          <section className="rounded-3xl border border-charcoal/10 bg-linen/40 p-7">
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-charcoal/50">
              Free
            </p>
            <p className="mt-3 font-serif text-4xl text-charcoal">$0</p>
            <p className="mt-1 font-serif text-sm text-charcoal/55">The daily ritual, forever.</p>
            <ul className="mt-6 flex flex-col gap-2.5 font-serif text-sm text-charcoal/70">
              {[
                'Daily ritual with reflective questions',
                '3 visual echoes every week',
                'Streaks, colour calendar and insights',
                'Still Water prompt deck',
                'One time capsule, one kindred echo',
                'Export your archive anytime',
              ].map((item) => (
                <li key={item} className="flex gap-2.5">
                  <Check size={14} strokeWidth={1.75} className="mt-0.5 shrink-0 text-sage" />
                  {item}
                </li>
              ))}
            </ul>
          </section>

          <section className="relative rounded-3xl bg-charcoal p-7 text-oatmeal shadow-xl">
            <span className="absolute -top-3 right-6 rounded-full bg-sage px-3 py-1 font-mono text-[9px] uppercase tracking-[0.2em] text-oatmeal">
              {PRICING.trialDays}-day free trial
            </span>
            <p className="font-mono text-[10px] uppercase tracking-[0.3em] text-oatmeal/50">
              Aura+
            </p>
            <div className="mt-3 flex items-end gap-2">
              <p className="font-serif text-4xl">{PRICING[interval].label}</p>
              <p className="mb-1.5 font-mono text-[10px] text-oatmeal/50">
                / {PRICING[interval].per}
              </p>
            </div>
            <div
              className="mt-3 inline-flex rounded-full bg-oatmeal/10 p-1"
              role="radiogroup"
              aria-label="Billing interval"
            >
              {(['year', 'month'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  role="radio"
                  aria-checked={interval === option}
                  onClick={() => setInterval(option)}
                  className={`rounded-full px-3 py-1 font-mono text-[9px] uppercase tracking-[0.2em] transition-colors ${
                    interval === option ? 'bg-oatmeal text-charcoal' : 'text-oatmeal/60'
                  }`}
                >
                  {option === 'year' ? `Yearly · save ${PRICING.year.saving}` : 'Monthly'}
                </button>
              ))}
            </div>
            <ul className="mt-6 flex flex-col gap-2.5 font-serif text-sm text-oatmeal/80">
              {PLUS_BENEFITS.map((item) => (
                <li key={item} className="flex gap-2.5">
                  <Check size={14} strokeWidth={1.75} className="mt-0.5 shrink-0 text-sage" />
                  {item}
                </li>
              ))}
            </ul>
            <button
              type="button"
              disabled={pending || billingOff || isPlus}
              onClick={() => void checkout(interval)}
              className="mt-7 w-full rounded-full bg-oatmeal py-3.5 font-mono text-[11px] uppercase tracking-[0.25em] text-charcoal transition-transform hover:scale-[1.01] disabled:opacity-60"
            >
              {isPlus
                ? 'You are on Aura+'
                : billingOff
                  ? 'Opening soon'
                  : pending
                    ? 'Opening…'
                    : 'Start free trial'}
            </button>
            <p className="mt-3 text-center font-mono text-[9px] tracking-wider text-oatmeal/45">
              {message ?? 'Cancel anytime from your Sanctuary.'}
            </p>
          </section>
        </div>

        <section className="mx-auto mt-16 max-w-3xl">
          <p className="text-center font-mono text-[10px] uppercase tracking-[0.3em] text-charcoal/40">
            Everything, side by side
          </p>
          <div className="mt-6 overflow-hidden rounded-2xl border border-charcoal/10">
            <table className="w-full text-left">
              <thead className="bg-linen/60">
                <tr className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/50">
                  <th className="px-4 py-3 font-normal">Feature</th>
                  <th className="w-28 px-2 py-3 text-center font-normal">Free</th>
                  <th className="w-28 px-2 py-3 text-center font-normal">Aura+</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(({ feature, label }) => (
                  <tr key={feature} className="border-t border-charcoal/[0.06]">
                    <td className="px-4 py-3 font-serif text-sm text-charcoal/80">{label}</td>
                    <td className="px-2 py-3 text-center">{cell(feature, 'FREE')}</td>
                    <td className="px-2 py-3 text-center">{cell(feature, 'PLUS')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-6 text-center font-serif text-sm text-charcoal/50">
            Your journal text stays on your device. Exports and crisis resources are free for
            everyone, always.
          </p>
        </section>
      </div>
    </div>
  )
}
