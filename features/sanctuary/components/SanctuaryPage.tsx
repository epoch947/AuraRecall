'use client'

import { useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'framer-motion'
import { BookHeart, Hourglass, KeyRound, LifeBuoy, MessageCircleHeart, Sun } from 'lucide-react'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import BackControl from '@/features/navigation/components/BackControl'
import { PlusPill } from '@/features/sanctuary/components/ui'
import TodayTab from '@/features/sanctuary/components/TodayTab'
import InsightsTab from '@/features/sanctuary/components/InsightsTab'
import CoachTab from '@/features/sanctuary/components/CoachTab'
import CapsulesTab from '@/features/sanctuary/components/CapsulesTab'
import KeepTab from '@/features/sanctuary/components/KeepTab'
import LibraryTab from '@/features/sanctuary/components/LibraryTab'

const TABS = [
  { id: 'today', label: 'Today', icon: Sun },
  { id: 'insights', label: 'Insights', icon: BookHeart },
  { id: 'ask', label: 'Coach', icon: MessageCircleHeart },
  { id: 'library', label: 'Library', icon: LifeBuoy },
  { id: 'capsules', label: 'Capsules', icon: Hourglass },
  { id: 'keep', label: 'Keep', icon: KeyRound },
] as const
export type SanctuaryTab = (typeof TABS)[number]['id']

function greeting(hour: number) {
  if (hour < 5) return 'Still awake'
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}

export default function SanctuaryPage() {
  const params = useSearchParams()
  const router = useRouter()
  const requested = params.get('tab')
  const [tab, setTab] = useState<SanctuaryTab>(
    TABS.some((t) => t.id === requested) ? (requested as SanctuaryTab) : 'today',
  )
  const [welcome, setWelcome] = useState(params.get('upgraded') === '1')
  const rawEchoes = useRitualStore((s) => s.pastEchoes)
  const echoes = useMemo(() => {
    const seen = new Set<string>()
    return rawEchoes.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
  }, [rawEchoes])
  const { isPlus } = usePlan()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const now = new Date()

  function selectTab(next: SanctuaryTab) {
    setTab(next)
    router.replace(`/sanctuary?tab=${next}`, { scroll: false })
  }

  return (
    <div className="h-dvh overflow-y-auto">
      <header className="mx-auto flex max-w-5xl flex-col gap-6 px-5 pb-4 pt-5 sm:px-8 sm:pt-7">
        <div className="flex items-center gap-3 pr-14">
          <BackControl href="/" label="Ritual" className="-ml-3" />
          <div className="ml-auto">
            {isPlus ? (
              <PlusPill />
            ) : (
              <button
                type="button"
                onClick={() => showUpgrade()}
                className="rounded-full border border-charcoal/20 px-3 py-1.5 font-mono text-[9px] uppercase tracking-[0.25em] text-charcoal/60 transition-colors hover:border-charcoal/50 hover:text-charcoal"
              >
                Try Aura+
              </button>
            )}
          </div>
        </div>
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.35em] text-charcoal/40">
            {now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="mt-2 font-serif text-3xl tracking-wide text-charcoal sm:text-4xl">
            {greeting(now.getHours())}.
          </h1>
        </div>
      </header>

      <nav
        aria-label="Sanctuary sections"
        className="sticky top-0 z-20 border-b border-charcoal/[0.07] bg-oatmeal/90 backdrop-blur-md"
      >
        <div className="mx-auto flex max-w-5xl gap-1 overflow-x-auto px-3 sm:px-6" role="tablist">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => selectTab(id)}
              className={`relative flex shrink-0 items-center gap-2 px-[7px] py-3.5 font-mono text-[10px] uppercase tracking-[0.08em] transition-colors sm:px-3 sm:tracking-[0.25em] ${
                tab === id ? 'text-charcoal' : 'text-charcoal/40 hover:text-charcoal/70'
              }`}
            >
              <Icon size={13} strokeWidth={1.5} aria-hidden="true" className="hidden sm:block" />
              {label}
              {tab === id && (
                <motion.span
                  layoutId="tab-underline"
                  className="absolute inset-x-[7px] -bottom-px h-px bg-charcoal sm:inset-x-3"
                />
              )}
            </button>
          ))}
        </div>
      </nav>

      <AnimatePresence>
        {welcome && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mx-auto mt-5 max-w-5xl px-5 sm:px-8"
          >
            <div className="flex items-center gap-3 rounded-2xl bg-charcoal px-5 py-4 text-oatmeal">
              <PlusPill className="bg-oatmeal/15" />
              <p className="font-serif text-sm">Welcome to Aura+. Everything is open now.</p>
              <button
                type="button"
                onClick={() => setWelcome(false)}
                className="ml-auto font-mono text-[9px] uppercase tracking-widest text-oatmeal/60 hover:text-oatmeal"
              >
                Close
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="mx-auto max-w-5xl px-5 pb-24 pt-6 sm:px-8">
        <motion.div
          key={tab}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] } }}
        >
          {tab === 'today' && <TodayTab echoes={echoes} onNavigate={selectTab} />}
          {tab === 'insights' && <InsightsTab echoes={echoes} />}
          {tab === 'ask' && <CoachTab echoes={echoes} />}
          {tab === 'library' && <LibraryTab echoes={echoes} />}
          {tab === 'capsules' && <CapsulesTab />}
          {tab === 'keep' && <KeepTab echoes={echoes} />}
        </motion.div>
      </main>
    </div>
  )
}
