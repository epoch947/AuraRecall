'use client'

import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useClerk } from '@clerk/nextjs'
import { Check, X } from 'lucide-react'
import { redirectResponseSchema } from '@/features/billing/contracts'
import { PRICING, type BillingInterval, type Feature } from '@/features/billing/plans'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import { PlusPill } from '@/features/sanctuary/components/ui'

const FEATURE_HEADLINES: Partial<Record<Feature, string>> = {
  visualEcho: 'Let every day become an image.',
  askArchive: 'A coach that has read your pages.',
  libraryPicks: 'Techniques chosen for the week you are having.',
  triggers: 'See every pattern behind your harder days.',
  sessionPrep: 'Walk into your next session prepared.',
  forecast: 'See tomorrow’s inner weather.',
  voice: 'Speak, and let Aura write it down.',
  vaultBackup: 'Keep your archive safe on every device.',
  echoBook: 'Hold a year of your life in your hands.',
  themes: 'Make the sanctuary your own.',
  capsules: 'Write to every future you.',
  kindred: 'Find the people who feel like you.',
  premiumPrompts: 'Six more ways into yourself.',
  moonReport: 'Read your patterns as often as you like.',
  graceDays: 'Keep your streak through busy days.',
}

export const PLUS_BENEFITS = [
  '60 visual echoes every month',
  'Reflective Coach — grounded in your pages and a vetted coping library',
  'Trigger Finder — every pattern behind your harder days',
  'Session Prep — a printable summary for your therapist',
  'Inner Forecast for tomorrow’s mood',
  'Voice journaling with transcription',
  'End-to-end encrypted cloud vault',
  'Echo Book — your year, ready to print',
  'Six premium prompt decks and four themes',
  'Unlimited time capsules and two grace days a month',
  'Eight kindred echoes from people who feel like you',
]

export function useCheckout() {
  const { isSignedIn, snapshot, refresh } = usePlan()
  const { openSignIn } = useClerk()
  const [pending, setPending] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  async function checkout(interval: BillingInterval) {
    if (!isSignedIn) {
      openSignIn()
      return
    }
    setPending(true)
    setMessage(null)
    try {
      const response = await fetch('/api/billing/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ interval }),
      })
      const parsed = redirectResponseSchema.safeParse(await response.json().catch(() => null))
      if (!response.ok || !parsed.success) {
        setMessage(
          response.status === 503
            ? 'Aura+ checkout opens very soon.'
            : 'Checkout could not start. Please try again.',
        )
        return
      }
      if (parsed.data.url.startsWith('/')) {
        await refresh()
        window.location.assign(parsed.data.url)
      } else {
        window.location.href = parsed.data.url
      }
    } finally {
      setPending(false)
    }
  }

  return { checkout, pending, message, billingOff: snapshot?.billingMode === 'off' }
}

export default function UpgradeSheet() {
  const { open, feature, reason, hide } = useUpgradeSheet()
  const { isPlus } = usePlan()
  const [interval, setInterval] = useState<BillingInterval>('year')
  const { checkout, pending, message, billingOff } = useCheckout()

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && hide()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, hide])

  useEffect(() => {
    if (isPlus) hide()
  }, [isPlus, hide])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[80] flex items-end justify-center bg-charcoal/40 backdrop-blur-sm sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={hide}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="upgrade-title"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1, transition: { duration: 0.45, ease: [0.4, 0, 0.2, 1] } }}
            exit={{ y: 40, opacity: 0 }}
            onClick={(event) => event.stopPropagation()}
            className="relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-oatmeal p-7 shadow-2xl sm:rounded-3xl"
          >
            <button
              type="button"
              onClick={hide}
              aria-label="Close"
              className="absolute right-5 top-5 rounded-full p-1.5 text-charcoal/40 hover:text-charcoal"
            >
              <X size={16} strokeWidth={1.5} />
            </button>

            <PlusPill />
            <h2 id="upgrade-title" className="mt-4 font-serif text-2xl leading-snug text-charcoal">
              {(feature && FEATURE_HEADLINES[feature]) ?? 'Go deeper with Aura+.'}
            </h2>
            {reason && <p className="mt-2 font-serif text-sm text-charcoal/55">{reason}</p>}

            <ul className="mt-6 flex flex-col gap-2.5">
              {PLUS_BENEFITS.map((benefit) => (
                <li
                  key={benefit}
                  className="flex items-start gap-2.5 font-serif text-sm text-charcoal/75"
                >
                  <Check size={14} strokeWidth={1.75} className="mt-0.5 shrink-0 text-sage" />
                  {benefit}
                </li>
              ))}
            </ul>

            <div
              className="mt-7 grid grid-cols-2 gap-2"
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
                  className={`relative rounded-2xl border p-4 text-left transition-colors ${
                    interval === option
                      ? 'border-charcoal bg-linen/70'
                      : 'border-charcoal/15 hover:border-charcoal/35'
                  }`}
                >
                  {option === 'year' && (
                    <span className="absolute -top-2 right-3 rounded-full bg-sage px-2 py-0.5 font-mono text-[8px] uppercase tracking-widest text-oatmeal">
                      Save {PRICING.year.saving}
                    </span>
                  )}
                  <span className="block font-mono text-[9px] uppercase tracking-[0.25em] text-charcoal/50">
                    {option === 'year' ? 'Yearly' : 'Monthly'}
                  </span>
                  <span className="mt-1 block font-serif text-xl text-charcoal">
                    {PRICING[option].label}
                  </span>
                  <span className="block font-mono text-[9px] text-charcoal/45">
                    {option === 'year' ? `${PRICING.year.monthlyEquivalent} / month` : 'per month'}
                  </span>
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={pending || billingOff}
              onClick={() => void checkout(interval)}
              className="mt-5 w-full rounded-full bg-charcoal py-3.5 font-mono text-[11px] uppercase tracking-[0.25em] text-oatmeal transition-colors hover:bg-charcoal/85 disabled:opacity-50"
            >
              {billingOff
                ? 'Opening soon'
                : pending
                  ? 'Opening…'
                  : `Start ${PRICING.trialDays}-day free trial`}
            </button>
            <p className="mt-3 text-center font-mono text-[9px] tracking-wider text-charcoal/40">
              {message ?? 'Cancel anytime. Your journal always stays yours.'}
            </p>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
