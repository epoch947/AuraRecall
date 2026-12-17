'use client'

import { useRef, useState } from 'react'
import Link from 'next/link'
import {
  ArrowUpRight,
  BellRing,
  BookOpen,
  Check,
  Coins,
  CloudUpload,
  Download,
  Lock,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import type { EchoRecord } from '@/features/journal/contracts'
import { useRitualStore } from '@/features/journal/store/useRitualStore'
import { redirectResponseSchema } from '@/features/billing/contracts'
import { handleQuotaResponse, usePlan, useUpgradeSheet } from '@/features/billing/usePlan'
import { vaultSnapshotSchema } from '@/features/sanctuary/contracts'
import { Button, Card, Eyebrow, Meter, PlusPill } from '@/features/sanctuary/components/ui'
import { buildArchive, mergeById, parseArchive } from '@/features/sanctuary/lib/archiveTransfer'
import { buildReminderIcs } from '@/features/sanctuary/lib/reminder'
import { SAFE_HARBOR_RESOURCES } from '@/features/sanctuary/lib/safety'
import { AURUM_MOOD_URL } from '@/features/sanctuary/lib/sister'
import { THEMES } from '@/features/sanctuary/lib/themes'
import { openVault, sealVault, VaultPassphraseError } from '@/features/sanctuary/lib/vaultCrypto'
import { useSanctuaryStore } from '@/features/sanctuary/store/useSanctuaryStore'

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  URL.revokeObjectURL(url)
}

const METERS = [
  ['visualEcho', 'Visual echoes'],
  ['askArchive', 'Archive questions'],
  ['moonReport', 'Moon reports'],
  ['voice', 'Voice entries'],
] as const

export default function KeepTab({ echoes }: { echoes: EchoRecord[] }) {
  const { isPlus, snapshot, usage, can, isSignedIn } = usePlan()
  const showUpgrade = useUpgradeSheet((s) => s.show)
  const importEchoes = useRitualStore((s) => s.importEchoes)
  const sanctuary = useSanctuaryStore()
  const fileRef = useRef<HTMLInputElement>(null)
  const [passphrase, setPassphrase] = useState('')
  const [vaultStatus, setVaultStatus] = useState<string | null>(null)
  const [vaultBusy, setVaultBusy] = useState(false)
  const [importStatus, setImportStatus] = useState<string | null>(null)

  async function manageBilling() {
    const response = await fetch('/api/billing/portal', { method: 'POST' })
    const parsed = redirectResponseSchema.safeParse(await response.json().catch(() => null))
    if (parsed.success) window.location.assign(parsed.data.url)
  }

  function exportArchive() {
    const file = buildArchive(echoes, sanctuary.capsules)
    download(
      `aura-recall-${file.exportedAt.slice(0, 10)}.json`,
      JSON.stringify(file, null, 2),
      'application/json',
    )
  }

  async function importArchive(file: File) {
    const archive = parseArchive(await file.text())
    if (!archive) return setImportStatus('That file is not an AuraRecall archive.')
    const added = importEchoes(archive.echoes)
    sanctuary.replaceCapsules(mergeById(sanctuary.capsules, archive.capsules))
    setImportStatus(`Imported ${added} new entr${added === 1 ? 'y' : 'ies'}.`)
  }

  async function backup() {
    if (!can('vaultBackup')) return showUpgrade('vaultBackup')
    if (passphrase.length < 8) return setVaultStatus('Use a passphrase of at least 8 characters.')
    setVaultBusy(true)
    setVaultStatus('Encrypting on this device…')
    try {
      const envelope = await sealVault(buildArchive(echoes, sanctuary.capsules), passphrase)
      const response = await fetch('/api/vault', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...envelope, entryCount: echoes.length }),
      })
      if (await handleQuotaResponse(response)) return setVaultStatus(null)
      if (!response.ok) return setVaultStatus('Backup failed. Please try again.')
      sanctuary.setVaultSyncedAt(new Date().toISOString())
      setVaultStatus(`Sealed ${echoes.length} entries. Only your passphrase can open them.`)
    } finally {
      setVaultBusy(false)
    }
  }

  async function restore() {
    if (!passphrase) return setVaultStatus('Enter the passphrase you used for the backup.')
    setVaultBusy(true)
    setVaultStatus('Fetching your vault…')
    try {
      const response = await fetch('/api/vault', { cache: 'no-store' })
      if (response.status === 404) return setVaultStatus('No vault has been saved yet.')
      const snapshot = vaultSnapshotSchema.safeParse(await response.json().catch(() => null))
      if (!snapshot.success) return setVaultStatus('The vault could not be read.')
      setVaultStatus('Decrypting on this device…')
      const archive = parseArchive(await openVault(snapshot.data, passphrase))
      if (!archive) return setVaultStatus('The vault opened, but its contents were not recognised.')
      const added = importEchoes(archive.echoes)
      sanctuary.replaceCapsules(mergeById(sanctuary.capsules, archive.capsules))
      setVaultStatus(`Restored ${added} new entr${added === 1 ? 'y' : 'ies'} from your vault.`)
    } catch (error) {
      setVaultStatus(error instanceof VaultPassphraseError ? error.message : 'Restore failed.')
    } finally {
      setVaultBusy(false)
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Membership */}
      <Card className="md:col-span-2">
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex-1">
            <Eyebrow>Membership</Eyebrow>
            <div className="mt-3 flex items-center gap-3">
              <p className="font-serif text-2xl text-charcoal">{isPlus ? 'Aura+' : 'Free'}</p>
              {isPlus && <PlusPill />}
            </div>
            <p className="mt-1 font-serif text-sm text-charcoal/55">
              {!isSignedIn
                ? 'Sign in to see your membership.'
                : isPlus
                  ? snapshot?.renewsAt
                    ? `${snapshot.cancelAtPeriodEnd ? 'Ends' : 'Renews'} ${new Date(snapshot.renewsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}.`
                    : 'Everything is open.'
                  : 'Writing is always free. Aura+ opens the deeper rooms.'}
            </p>
          </div>
          {isPlus ? (
            snapshot?.canManage && (
              <Button variant="line" onClick={() => void manageBilling()}>
                Manage billing
              </Button>
            )
          ) : (
            <Button onClick={() => showUpgrade()}>Explore Aura+</Button>
          )}
        </div>
        {snapshot && (
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {METERS.map(([feature, label]) => {
              const u = usage(feature)
              return u ? <Meter key={feature} label={label} used={u.used} limit={u.limit} /> : null
            })}
          </div>
        )}
      </Card>

      {/* Vault */}
      <Card>
        <div className="flex items-center gap-2">
          <ShieldCheck size={14} strokeWidth={1.5} className="text-charcoal/50" />
          <Eyebrow>Encrypted vault</Eyebrow>
          {!can('vaultBackup') && <PlusPill className="ml-auto" />}
        </div>
        <p className="mt-3 font-serif text-sm leading-relaxed text-charcoal/65">
          Your archive is encrypted on this device before it leaves. We store only ciphertext —
          without your passphrase, nobody can read it. Not even us.
        </p>
        <input
          type="password"
          value={passphrase}
          onChange={(e) => setPassphrase(e.target.value)}
          placeholder="Vault passphrase"
          autoComplete="new-password"
          className="mt-4 w-full rounded-full border border-charcoal/15 bg-oatmeal/60 px-4 py-2.5 font-mono text-sm text-charcoal outline-none focus:border-charcoal/40"
        />
        <div className="mt-3 flex flex-wrap gap-2">
          <Button onClick={() => void backup()} disabled={vaultBusy || !isSignedIn}>
            {can('vaultBackup') ? (
              <CloudUpload size={12} strokeWidth={1.75} />
            ) : (
              <Lock size={11} strokeWidth={1.75} />
            )}
            Back up
          </Button>
          <Button variant="line" onClick={() => void restore()} disabled={vaultBusy || !isSignedIn}>
            Restore
          </Button>
        </div>
        <p
          className="mt-3 min-h-[1rem] font-mono text-[10px] leading-relaxed text-charcoal/50"
          role="status"
        >
          {vaultStatus ??
            (sanctuary.vaultSyncedAt
              ? `Last sealed ${new Date(sanctuary.vaultSyncedAt).toLocaleString('en-GB')}`
              : 'If you forget the passphrase, the vault cannot be recovered.')}
        </p>
      </Card>

      {/* Echo Book + export */}
      <Card>
        <div className="flex items-center gap-2">
          <BookOpen size={14} strokeWidth={1.5} className="text-charcoal/50" />
          <Eyebrow>Echo Book</Eyebrow>
          {!can('echoBook') && <PlusPill className="ml-auto" />}
        </div>
        <p className="mt-3 font-serif text-sm leading-relaxed text-charcoal/65">
          Your year as a book: every colour, every question, every page — laid out to print or save
          as PDF.
        </p>
        <Link
          href="/book"
          className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-full bg-charcoal px-5 font-mono text-[10px] uppercase tracking-[0.22em] text-oatmeal hover:bg-charcoal/85"
        >
          Open the book
        </Link>
        <div className="my-5 h-px bg-charcoal/[0.07]" />
        <Eyebrow>Your data, always portable</Eyebrow>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="line" onClick={exportArchive} disabled={echoes.length === 0}>
            <Download size={12} strokeWidth={1.75} /> Export JSON
          </Button>
          <Button variant="line" onClick={() => fileRef.current?.click()}>
            <Upload size={12} strokeWidth={1.75} /> Import
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void importArchive(file)
              e.target.value = ''
            }}
          />
        </div>
        {importStatus && (
          <p className="mt-2 font-mono text-[10px] text-charcoal/50">{importStatus}</p>
        )}
      </Card>

      {/* Sister app */}
      <Card>
        <div className="flex items-center gap-2">
          <Coins size={14} strokeWidth={1.5} className="text-charcoal/50" />
          <Eyebrow>Mood &amp; money · Aurum</Eyebrow>
        </div>
        <p className="mt-3 font-serif text-sm leading-relaxed text-charcoal/65">
          Aurum, our sister app, shows how your feelings move your spending. Export your archive,
          then import it in Aurum under Mood &amp; money: each day’s colour becomes that day’s mood.
          Only dates and colours are read; your words stay here.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="line" onClick={exportArchive} disabled={echoes.length === 0}>
            <Download size={12} strokeWidth={1.75} /> Export for Aurum
          </Button>
          <a
            href={AURUM_MOOD_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-10 items-center gap-2 rounded-full bg-charcoal px-5 font-mono text-[10px] uppercase tracking-[0.22em] text-oatmeal hover:bg-charcoal/85"
          >
            Open Aurum <ArrowUpRight size={12} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </Card>

      {/* Themes */}
      <Card>
        <Eyebrow>Sanctuary themes</Eyebrow>
        <div className="mt-4 grid grid-cols-5 gap-2">
          {THEMES.map((theme) => {
            const locked = theme.plus && !can('themes')
            const active = sanctuary.themeId === theme.id
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => (locked ? showUpgrade('themes') : sanctuary.setTheme(theme.id))}
                className="group flex flex-col items-center gap-2"
                aria-pressed={active}
                title={`${theme.name} — ${theme.mood}`}
              >
                <span
                  className={`relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border transition-transform group-hover:scale-105 ${
                    active
                      ? 'border-charcoal ring-2 ring-charcoal/30 ring-offset-2 ring-offset-linen'
                      : 'border-charcoal/10'
                  }`}
                  style={{
                    background: `linear-gradient(135deg, rgb(${theme.colors.oatmeal}) 50%, rgb(${theme.colors.sage}) 50%)`,
                  }}
                >
                  {active && <Check size={14} style={{ color: `rgb(${theme.colors.charcoal})` }} />}
                  {locked && <Lock size={11} style={{ color: `rgb(${theme.colors.charcoal})` }} />}
                </span>
                <span className="text-center font-mono text-[8px] uppercase tracking-wider text-charcoal/55">
                  {theme.name}
                </span>
              </button>
            )
          })}
        </div>
      </Card>

      {/* Reminder */}
      <Card>
        <div className="flex items-center gap-2">
          <BellRing size={14} strokeWidth={1.5} className="text-charcoal/50" />
          <Eyebrow>Gentle reminder</Eyebrow>
        </div>
        <p className="mt-3 font-serif text-sm text-charcoal/65">
          Add a quiet daily moment to your own calendar — no notifications to manage, no app to keep
          open.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <input
            type="time"
            value={sanctuary.reminderTime}
            onChange={(e) => sanctuary.setReminderTime(e.target.value)}
            className="rounded-full border border-charcoal/15 bg-oatmeal/60 px-4 py-2 font-mono text-sm text-charcoal outline-none"
          />
          <Button
            variant="line"
            onClick={() =>
              download(
                'aura-ritual.ics',
                buildReminderIcs({
                  time: sanctuary.reminderTime,
                  url: `${window.location.origin}/sanctuary`,
                }),
                'text/calendar',
              )
            }
          >
            Add to calendar
          </Button>
        </div>
      </Card>

      {/* Safe harbor */}
      <Card className="md:col-span-2">
        <Eyebrow>Safe harbor</Eyebrow>
        <p className="mt-3 font-serif text-sm text-charcoal/65">
          AuraRecall is a journal, not a therapist. If things feel too heavy, people are ready to
          listen — free, confidential, any time.
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {SAFE_HARBOR_RESOURCES.map((r) => (
            <a
              key={r.name}
              href={r.href}
              target={r.href.startsWith('http') ? '_blank' : undefined}
              rel="noreferrer"
              className="rounded-xl border border-charcoal/10 px-4 py-3 transition-colors hover:border-charcoal/30"
            >
              <span className="block font-mono text-[9px] uppercase tracking-[0.2em] text-charcoal/40">
                {r.region}
              </span>
              <span className="block font-serif text-sm text-charcoal">{r.name}</span>
              <span className="block font-mono text-[11px] text-charcoal/60">{r.contact}</span>
            </a>
          ))}
        </div>
      </Card>
    </div>
  )
}
