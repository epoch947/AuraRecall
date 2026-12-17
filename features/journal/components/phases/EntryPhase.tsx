'use client'

import { motion } from 'framer-motion'
import { Archive, ArrowUpRight, Coins, Waves, Mail, Sun, Sparkles } from 'lucide-react'
import Link from 'next/link'
import { useAuth, useClerk } from '@clerk/nextjs'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import { phaseVariants } from '@/features/journal/components/RitualContainer'
import AuraField from '@/features/calm/components/AuraField'
import { AURUM_URL } from '@/features/sanctuary/lib/sister'

export default function EntryPhase() {
  const { advanceTo, viewArchive, injectDummyData, zenCompleted } = useRitualStore()
  const { isLoaded, isSignedIn } = useAuth()
  const { openSignIn } = useClerk()

  function beginRitual() {
    if (!isLoaded) return
    if (!isSignedIn) {
      openSignIn()
      return
    }
    advanceTo(zenCompleted ? 'SAMPLING' : 'ZEN_TIMER')
  }

  return (
    <motion.div
      variants={phaseVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="relative h-full w-full overflow-hidden"
    >
      {/* Dev data injector — development only */}
      {process.env.NODE_ENV === 'development' && (
        <button
          type="button"
          onClick={injectDummyData}
          className="absolute top-4 left-4 z-50 font-mono text-[9px]
                     text-oatmeal/30 hover:text-oatmeal/70 tracking-widest
                     uppercase transition-colors duration-300"
        >
          [dev: inject data]
        </button>
      )}

      {/* Full-screen background video */}
      <video
        src="/assets/1_2.mp4"
        autoPlay
        muted
        loop
        playsInline
        className="absolute inset-0 w-full h-full object-cover"
      />

      {/* Gradient veil for legibility */}
      <div className="absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/50" />

      {/* Touch the water: soft light follows the pointer, taps ripple outwards. */}
      <AuraField variant="ripples" className="absolute inset-0" />

      {/* Scrollable foreground keeps the cinematic background fixed on compact screens. */}
      <div className="relative z-10 h-full touch-pan-y overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch]">
        <div
          className="relative flex min-h-full flex-col px-4
                     pb-[calc(5rem+env(safe-area-inset-bottom))]
                     pt-[calc(4.5rem+env(safe-area-inset-top))]
                     sm:px-0 sm:py-0"
        >
          {/* Content */}
          <div className="flex flex-1 items-center justify-center py-10">
            <div className="flex flex-col items-center gap-6 px-4 text-center sm:px-8">
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.8, duration: 0.9, ease: [0.4, 0, 0.2, 1] }}
                className="font-serif text-4xl md:text-5xl text-oatmeal tracking-widest leading-relaxed"
              >
                Listen to your inner pulse
              </motion.h1>

              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.7 }}
                transition={{ delay: 1.4, duration: 0.7 }}
                className="font-mono text-xs text-linen tracking-[0.35em] uppercase"
              >
                AuraRecall · a moment of clarity
              </motion.p>

              {/* Begin button with glow */}
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 2.0, duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
                whileHover={{
                  scale: 1.05,
                  boxShadow: '0 0 40px rgba(230,228,224,0.5)',
                }}
                whileTap={{ scale: 0.97 }}
                onClick={beginRitual}
                disabled={!isLoaded}
                className="mt-4 px-12 py-3.5 border border-linen/60 text-linen font-mono
                           text-sm tracking-[0.3em] uppercase
                           hover:bg-linen/10 transition-colors duration-300
                           shadow-[0_0_20px_rgba(230,228,224,0.2)]"
              >
                {isSignedIn ? (zenCompleted ? 'Resume' : 'Begin') : 'Sign in to begin'}
              </motion.button>

              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 2.6, duration: 0.8 }}
              >
                <Link
                  href="/sanctuary"
                  className="inline-flex items-center gap-2 font-serif text-sm italic text-linen/70 underline-offset-4 transition-colors hover:text-linen hover:underline"
                >
                  <Sun size={13} strokeWidth={1.5} />
                  or visit your Sanctuary
                </Link>
              </motion.div>
            </div>
          </div>

          {/* Bottom navigation — in normal flow on mobile, overlaid on larger screens. */}
          <motion.nav
            aria-label="Primary"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 3.0, duration: 0.8 }}
            className="flex w-full shrink-0 flex-wrap items-center justify-center gap-x-5 gap-y-3 px-2
                       sm:absolute sm:bottom-10 sm:left-1/2 sm:w-auto sm:-translate-x-1/2
                       sm:flex-nowrap sm:gap-8 sm:px-0"
          >
            <Link
              href="/sanctuary"
              className="flex items-center gap-2 font-mono text-[10px]
                         text-oatmeal/60 hover:text-oatmeal
                         tracking-[0.35em] uppercase transition-colors duration-500"
            >
              <Sun size={11} strokeWidth={1.5} />
              Sanctuary
            </Link>

            <Link
              href="/resonance"
              className="flex items-center gap-2 font-mono text-[10px]
                         text-oatmeal/40 hover:text-oatmeal/80
                         tracking-[0.35em] uppercase transition-colors duration-500"
            >
              <Waves size={11} strokeWidth={1.5} />
              Resonance Pool
            </Link>

            <button
              type="button"
              onClick={viewArchive}
              className="flex items-center gap-2 font-mono text-[10px]
                         text-oatmeal/40 hover:text-oatmeal/80
                         tracking-[0.35em] uppercase transition-colors duration-500"
            >
              <Archive size={11} strokeWidth={1.5} />
              Memory Archive
            </button>

            <Link
              href="/inbox"
              className="flex items-center gap-2 font-mono text-[10px]
                         text-oatmeal/40 hover:text-oatmeal/80
                         tracking-[0.35em] uppercase transition-colors duration-500"
            >
              <Mail size={11} strokeWidth={1.5} />
              Inbox
            </Link>

            <Link
              href="/pricing"
              className="flex items-center gap-2 font-mono text-[10px]
                         text-oatmeal/40 hover:text-oatmeal/80
                         tracking-[0.35em] uppercase transition-colors duration-500"
            >
              <Sparkles size={11} strokeWidth={1.5} />
              Aura+
            </Link>

            <a
              href={AURUM_URL}
              target="_blank"
              rel="noopener noreferrer"
              title="Aurum, our sister app for mindful money (opens in a new tab)"
              className="flex items-center gap-2 font-mono text-[10px]
                         text-oatmeal/40 hover:text-oatmeal/80
                         tracking-[0.35em] uppercase transition-colors duration-500"
            >
              <Coins size={11} strokeWidth={1.5} />
              Aurum
              <ArrowUpRight size={10} strokeWidth={1.5} aria-hidden="true" />
            </a>
          </motion.nav>
        </div>
      </div>
    </motion.div>
  )
}
