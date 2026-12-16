'use client'

import { motion } from 'framer-motion'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import { phaseVariants } from '@/features/journal/components/RitualContainer'
import SlideCinema from '@/features/journal/components/SlideCinema'
import { formatWeatherLabel } from '@/features/journal/lib/weather'
import { useUpgradeSheet } from '@/features/billing/usePlan'

export default function CinemaPhase() {
  const { echoData, moodText, moodColor, weatherData, saveAndReset } = useRitualStore()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const visual = echoData?.visual

  const cinemaData = {
    imageUrl: echoData?.imageUrl ?? null,
    insight: echoData?.insight ?? 'Your moment is held in stillness.',
    originalText: moodText,
    weather: formatWeatherLabel(weatherData),
    semanticColor: moodColor,
    date: new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }),
  }

  return (
    <motion.div
      variants={phaseVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="relative w-full h-full"
    >
      <SlideCinema echoData={cinemaData} onReset={saveAndReset} />
      {visual && !visual.included && (
        <button
          type="button"
          onClick={() => showUpgrade('visualEcho')}
          className="absolute bottom-[calc(1.25rem+env(safe-area-inset-bottom))] left-1/2 z-40 -translate-x-1/2 rounded-full bg-charcoal/70 px-4 py-2 font-mono text-[9px] uppercase tracking-[0.2em] text-oatmeal/80 backdrop-blur hover:text-oatmeal"
        >
          Text echo today · visuals return{' '}
          {visual.resetsAt
            ? new Date(visual.resetsAt).toLocaleDateString('en-GB', { weekday: 'long' })
            : 'soon'}{' '}
          · Aura+ for more
        </button>
      )}
    </motion.div>
  )
}
