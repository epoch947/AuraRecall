'use client'

import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Moon } from 'lucide-react'
import { useRitualStore, type EchoRecord } from '@/features/journal/store/useRitualStore'
import { phaseVariants } from '@/features/journal/components/RitualContainer'
import TopographyMap from '@/features/journal/components/TopographyMap'
import type { Pattern } from '@/features/journal/contracts'
import BackControl from '@/features/navigation/components/BackControl'
import { handleQuotaResponse } from '@/features/billing/usePlan'

function MemoryPixel({
  record,
  onHover,
}: {
  record: EchoRecord
  onHover: (r: EchoRecord | null) => void
}) {
  return (
    <motion.div
      className="aspect-square cursor-default"
      style={{ backgroundColor: record.semanticColor }}
      whileHover={{
        scale: 1.08,
        zIndex: 10,
        transition: { duration: 0.2, ease: [0.4, 0, 0.2, 1] },
      }}
      onHoverStart={() => onHover(record)}
      onHoverEnd={() => onHover(null)}
    />
  )
}

export default function ArchiveGallery() {
  const { pastEchoes: rawEchoes, leaveRitual } = useRitualStore()
  // Deduplicate by ID — guards against stale persisted store having duplicate entries
  const seen = new Set<string>()
  const pastEchoes = rawEchoes.filter((e) => (seen.has(e.id) ? false : (seen.add(e.id), true)))
  const [hoveredRecord, setHoveredRecord] = useState<EchoRecord | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [patterns, setPatterns] = useState<Pattern[] | null>(null)
  const [viewMode, setViewMode] = useState<'mosaic' | 'topography'>('topography')

  useEffect(() => {
    if (!patterns) return

    function closeReport(event: KeyboardEvent) {
      if (event.key === 'Escape') setPatterns(null)
    }

    window.addEventListener('keydown', closeReport)
    return () => window.removeEventListener('keydown', closeReport)
  }, [patterns])

  async function handleAnalyze() {
    setIsAnalyzing(true)
    try {
      const echoes = pastEchoes.map((e) => ({
        text: e.originalText,
        color: e.semanticColor,
        weather: e.weather,
        date: e.createdAt,
      }))
      const res = await fetch('/api/generate-pattern', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ echoes }),
      })
      if (await handleQuotaResponse(res)) return
      const data = (await res.json()) as { patterns?: Pattern[] }
      if (data.patterns) setPatterns(data.patterns)
    } catch (err) {
      console.error('[ArchiveGallery] pattern analysis failed:', err)
    } finally {
      setIsAnalyzing(false)
    }
  }

  return (
    <motion.div
      variants={phaseVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="relative w-full h-full bg-oatmeal overflow-y-auto"
    >
      {/* Sticky header */}
      <div className="sticky top-0 z-20 flex items-center gap-4 bg-oatmeal/90 pb-4 pl-4 pr-16 pt-4 backdrop-blur-sm sm:gap-6 sm:pl-8 sm:pr-20 sm:pt-6">
        <BackControl onClick={leaveRitual} label="Back to present" compactOnMobile />
        <p className="font-mono text-[10px] text-charcoal/30 tracking-[0.35em] uppercase">
          Aura Topography
        </p>

        {/* View toggle */}
        <div className="flex items-center gap-4">
          {(['topography', 'mosaic'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setViewMode(mode)}
              className={`font-mono text-[10px] tracking-[0.25em] uppercase transition-colors duration-200
                          ${viewMode === mode ? 'text-charcoal' : 'text-charcoal/25 hover:text-charcoal/50'}`}
            >
              {mode === 'topography' ? 'Map' : 'Grid'}
            </button>
          ))}
        </div>

        {pastEchoes.length >= 5 && (
          <button
            onClick={handleAnalyze}
            disabled={isAnalyzing}
            className="ml-auto flex items-center gap-2 font-mono text-[10px]
                       text-charcoal/50 hover:text-charcoal tracking-[0.25em]
                       uppercase transition-colors duration-300 disabled:pointer-events-none"
          >
            <motion.span
              animate={isAnalyzing ? { opacity: [1, 0.3, 1] } : { opacity: 1 }}
              transition={isAnalyzing ? { duration: 1.8, repeat: Infinity, ease: 'easeInOut' } : {}}
            >
              <Moon size={12} strokeWidth={1.5} />
            </motion.span>
            {isAnalyzing ? 'Reading...' : 'Moon Report'}
          </button>
        )}
      </div>

      {/* Main visualization */}
      {pastEchoes.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 pt-32 opacity-40">
          <p className="font-serif text-lg text-charcoal">No echoes yet.</p>
          <p className="font-mono text-[10px] text-charcoal tracking-[0.3em] uppercase">
            Begin your first ritual.
          </p>
        </div>
      ) : viewMode === 'topography' ? (
        <div className="w-full" style={{ height: 'calc(100vh - 80px)' }}>
          <TopographyMap echoes={pastEchoes} />
        </div>
      ) : (
        <div className="max-w-5xl mx-auto px-8 py-16">
          <div className="grid grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-1">
            {[...pastEchoes].reverse().map((record) => (
              <MemoryPixel key={record.id} record={record} onHover={setHoveredRecord} />
            ))}
          </div>
        </div>
      )}

      {/* Analyzing — loading overlay */}
      <AnimatePresence>
        {isAnalyzing && (
          <motion.div
            key="analyzing-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
            className="fixed inset-0 z-50 bg-oatmeal/80 backdrop-blur-sm
                       flex items-center justify-center"
          >
            <motion.p
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
              className="font-serif text-lg text-charcoal/50 tracking-widest italic"
            >
              Consulting the echoes…
            </motion.p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Moon Phase Report overlay */}
      <AnimatePresence>
        {patterns && (
          <motion.div
            key="pattern-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="moon-report-title"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-0 z-50 bg-charcoal/95 backdrop-blur-md
                       flex flex-col items-center justify-center overflow-y-auto px-8 py-16"
          >
            <BackControl
              onClick={() => setPatterns(null)}
              label="Close report"
              tone="on-dark"
              icon="close"
              compactOnMobile
              className="fixed left-4 top-4 z-[60] sm:left-6 sm:top-5"
            />
            <p
              id="moon-report-title"
              className="font-mono text-[10px] text-oatmeal/30 tracking-[0.35em] uppercase mb-24"
            >
              Subconscious Patterns
            </p>
            <motion.div
              className="flex flex-col items-center gap-24 max-w-2xl w-full"
              initial="hidden"
              animate="visible"
              variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.45 } } }}
            >
              {patterns.map((pattern, i) => (
                <motion.div
                  key={i}
                  className="flex flex-col gap-4 text-center"
                  variants={{
                    hidden: { opacity: 0, y: 24 },
                    visible: {
                      opacity: 1,
                      y: 0,
                      transition: { duration: 0.8, ease: [0.4, 0, 0.2, 1] },
                    },
                  }}
                >
                  <h2 className="font-serif text-2xl text-oatmeal tracking-widest leading-tight">
                    {pattern.title}
                  </h2>
                  <p className="font-serif text-lg text-oatmeal/70 leading-relaxed max-w-2xl text-center">
                    {pattern.description}
                  </p>
                </motion.div>
              ))}
            </motion.div>
            <button
              onClick={() => setPatterns(null)}
              className="mt-24 font-mono text-[10px] text-oatmeal/30 hover:text-oatmeal/70
                         tracking-[0.35em] uppercase transition-colors duration-300"
            >
              Return to archive
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Hover tooltip — fixed bottom panel (mosaic view only) */}
      <AnimatePresence>
        {viewMode === 'mosaic' && hoveredRecord && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.25, ease: [0.4, 0, 0.2, 1] }}
            className="fixed bottom-0 inset-x-0 z-30 bg-oatmeal/95 backdrop-blur-sm
                       border-t border-sage/20 px-8 py-5 flex items-start gap-6"
          >
            <div
              className="w-4 h-4 rounded-sm flex-shrink-0 mt-0.5"
              style={{ backgroundColor: hoveredRecord.semanticColor }}
            />
            <div className="flex flex-col gap-1">
              <p className="font-mono text-[10px] text-charcoal/50 tracking-[0.25em] uppercase">
                {new Date(hoveredRecord.createdAt).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </p>
              <p className="font-serif text-sm text-charcoal/70 leading-relaxed italic max-w-lg">
                {hoveredRecord.insight}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}
