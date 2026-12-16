'use client'

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Hourglass, MailOpen, Trash2 } from 'lucide-react'
import { usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import { Button, Card, Eyebrow } from '@/features/sanctuary/components/ui'
import {
  CAPSULE_PRESETS,
  canSealAnother,
  capsuleState,
  timeUntil,
} from '@/features/sanctuary/lib/capsules'
import { addDays } from '@/features/sanctuary/lib/days'
import { useSanctuaryStore } from '@/features/sanctuary/store/useSanctuaryStore'

const CAPSULE_COLORS = ['#B9B99D', '#C9A9A6', '#9FB1C4', '#D4B483', '#8E8AA8']

export default function CapsulesTab() {
  const { capsules, addCapsule, openCapsule, removeCapsule } = useSanctuaryStore()
  const { limit } = usePlan()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [days, setDays] = useState<number>(CAPSULE_PRESETS[1].days)
  const [color, setColor] = useState(CAPSULE_COLORS[0])
  const now = useMemo(() => new Date(), [])
  const capsuleLimit = limit('capsules')
  const canSeal = canSealAnother(capsules, capsuleLimit, now)
  const sorted = [...capsules].sort((a, b) => a.openAt.localeCompare(b.openAt))

  function seal() {
    if (!canSeal) return showUpgrade('capsules')
    if (!title.trim() || !body.trim()) return
    addCapsule({
      title: title.trim(),
      body: body.trim(),
      color,
      openAt: addDays(new Date(), days).toISOString(),
    })
    setTitle('')
    setBody('')
  }

  return (
    <div className="grid gap-4 md:grid-cols-5">
      <Card className="md:col-span-3">
        <Eyebrow>Write to a future you</Eyebrow>
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={80}
          placeholder="Dear me, in spring…"
          className="mt-4 w-full bg-transparent font-serif text-xl text-charcoal outline-none placeholder:text-charcoal/30"
        />
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={5000}
          rows={6}
          placeholder="What do you hope will have changed? What do you hope never will?"
          className="mt-3 w-full resize-none rounded-xl border border-charcoal/10 bg-oatmeal/60 p-4 font-serif text-base leading-relaxed text-charcoal outline-none placeholder:text-charcoal/30 focus:border-charcoal/30"
        />
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/45">
            Opens in
          </span>
          {CAPSULE_PRESETS.map((preset) => (
            <button
              key={preset.days}
              type="button"
              onClick={() => setDays(preset.days)}
              className={`rounded-full border px-3 py-1 font-mono text-[10px] tracking-wider transition-colors ${
                days === preset.days
                  ? 'border-charcoal bg-charcoal text-oatmeal'
                  : 'border-charcoal/15 text-charcoal/60'
              }`}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2">
          <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/45">
            Seal colour
          </span>
          {CAPSULE_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={`Seal colour ${c}`}
              onClick={() => setColor(c)}
              className={`h-5 w-5 rounded-full transition-transform ${color === c ? 'scale-110 ring-2 ring-charcoal/50 ring-offset-2 ring-offset-linen' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <div className="mt-6 flex items-center gap-4">
          <Button onClick={seal} disabled={canSeal && (!title.trim() || !body.trim())}>
            <Hourglass size={12} strokeWidth={1.75} />
            {canSeal ? 'Seal capsule' : 'Seal more with Aura+'}
          </Button>
          {capsuleLimit !== null && (
            <span className="font-mono text-[9px] uppercase tracking-wider text-charcoal/40">
              Free: {capsuleLimit} sealed at a time
            </span>
          )}
        </div>
      </Card>

      <div className="flex flex-col gap-3 md:col-span-2">
        {sorted.length === 0 && (
          <Card className="py-10 text-center">
            <p className="font-serif text-base text-charcoal/60">No capsules yet.</p>
            <p className="mt-1 font-serif text-sm text-charcoal/45">
              The first one is always the hardest to wait for.
            </p>
          </Card>
        )}
        <AnimatePresence initial={false}>
          {sorted.map((capsule) => {
            const state = capsuleState(capsule, now)
            return (
              <motion.div
                key={capsule.id}
                layout
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="relative overflow-hidden rounded-2xl border border-charcoal/[0.08] bg-linen/45 p-5"
              >
                <div
                  className="absolute inset-y-0 left-0 w-1.5"
                  style={{ backgroundColor: capsule.color }}
                />
                <div className="flex items-start gap-3 pl-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-serif text-base text-charcoal">{capsule.title}</p>
                    <p className="mt-1 font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/45">
                      {state === 'sealed'
                        ? timeUntil(capsule.openAt, now)
                        : `sealed ${new Date(capsule.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}`}
                    </p>
                  </div>
                  {state === 'ready' && (
                    <Button variant="line" onClick={() => openCapsule(capsule.id)}>
                      <MailOpen size={12} strokeWidth={1.75} /> Open
                    </Button>
                  )}
                  {state !== 'ready' && (
                    <button
                      type="button"
                      aria-label="Delete capsule"
                      onClick={() =>
                        window.confirm('Let this capsule go?') && removeCapsule(capsule.id)
                      }
                      className="p-1 text-charcoal/25 hover:text-charcoal/60"
                    >
                      <Trash2 size={13} strokeWidth={1.5} />
                    </button>
                  )}
                </div>
                {state === 'opened' && (
                  <motion.p
                    initial={{ opacity: 0, filter: 'blur(6px)' }}
                    animate={{ opacity: 1, filter: 'blur(0px)', transition: { duration: 1.2 } }}
                    className="mt-3 whitespace-pre-wrap pl-2 font-serif text-sm leading-relaxed text-charcoal/75"
                  >
                    {capsule.body}
                  </motion.p>
                )}
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </div>
  )
}
