import { describe, expect, it } from 'vitest'
import { buildArchive, mergeById, parseArchive } from './archiveTransfer'
import { canSealAnother, capsuleState, timeUntil, type Capsule } from './capsules'
import { buildReminderIcs } from './reminder'
import { detectCrisisLanguage } from './safety'
import { resolveTheme } from './themes'
import { openVault, sealVault, VaultPassphraseError } from './vaultCrypto'

const now = new Date('2026-12-16T12:00:00Z')
const capsule = (id: string, openAt: string, openedAt: string | null = null): Capsule => ({
  id,
  createdAt: '2026-12-01T00:00:00Z',
  openAt,
  title: 'Dear me',
  body: 'Hello',
  color: '#ccc',
  openedAt,
})

describe('time capsules', () => {
  it('moves from sealed to ready to opened', () => {
    expect(capsuleState(capsule('a', '2027-01-01T00:00:00Z'), now)).toBe('sealed')
    expect(capsuleState(capsule('a', '2026-12-01T00:00:00Z'), now)).toBe('ready')
    expect(capsuleState(capsule('a', '2026-12-01T00:00:00Z', '2026-12-02T00:00:00Z'), now)).toBe(
      'opened',
    )
  })

  it('limits free writers to one unopened capsule', () => {
    const sealed = [capsule('a', '2027-06-01T00:00:00Z')]
    expect(canSealAnother(sealed, 1, now)).toBe(false)
    expect(
      canSealAnother([capsule('a', '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z')], 1, now),
    ).toBe(true)
    expect(canSealAnother(sealed, null, now)).toBe(true)
  })

  it('describes the wait in human terms', () => {
    expect(timeUntil('2026-12-17T12:00:00Z', now)).toBe('opens in 1 day')
    expect(timeUntil('2027-03-16T12:00:00Z', now)).toBe('opens in 3 months')
    expect(timeUntil('2027-12-16T12:00:00Z', now)).toBe('opens in 1 year')
    expect(timeUntil('2026-12-01T00:00:00Z', now)).toBe('ready to open')
  })
})

describe('encrypted vault', () => {
  const data = { echoes: [{ id: '1', originalText: '雨のあとで — after the rain' }] }

  it('round-trips with the right passphrase and never stores plaintext', async () => {
    const envelope = await sealVault(data, 'correct horse battery staple')
    expect(envelope.ciphertext).not.toContain('rain')
    expect(atob(envelope.iv)).toHaveLength(12)
    expect(await openVault(envelope, 'correct horse battery staple')).toEqual(data)
  })

  it('rejects a wrong passphrase and tampered ciphertext', async () => {
    const envelope = await sealVault(data, 'right')
    await expect(openVault(envelope, 'wrong')).rejects.toBeInstanceOf(VaultPassphraseError)
    const bytes = atob(envelope.ciphertext)
    const flipped = String.fromCharCode(bytes.charCodeAt(0) ^ 1) + bytes.slice(1)
    await expect(
      openVault({ ...envelope, ciphertext: btoa(flipped) }, 'right'),
    ).rejects.toBeInstanceOf(VaultPassphraseError)
  })
})

describe('archive export and import', () => {
  const echo = (id: string, createdAt: string, text = 'x') => ({
    id,
    createdAt,
    originalText: text,
    semanticColor: '#ccc',
    weather: 'Clear',
    imageUrl: null,
    insight: 'q',
  })

  it('round-trips through JSON and rejects foreign files', () => {
    const file = JSON.stringify(buildArchive([echo('1', '2026-01-01')], [], now))
    expect(parseArchive(file)?.echoes).toHaveLength(1)
    expect(parseArchive('{"app":"other"}')).toBeNull()
    expect(parseArchive('not json')).toBeNull()
  })

  it('merges by id, keeping local copies and chronological order', () => {
    const merged = mergeById(
      [echo('2', '2026-02-01', 'local')],
      [echo('2', '2026-02-01', 'incoming'), echo('1', '2026-01-01')],
    )
    expect(merged.map((e) => e.id)).toEqual(['1', '2'])
    expect(merged[1].originalText).toBe('local')
  })
})

describe('ritual reminder calendar file', () => {
  it('produces a daily, CRLF-delimited event with escaped text', () => {
    const ics = buildReminderIcs({
      time: '21:30',
      start: new Date(2026, 11, 16),
      url: 'https://aura.example/',
    })
    expect(ics.split('\r\n')).toContain('RRULE:FREQ=DAILY')
    expect(ics).toContain('DTSTART:20261216T213000')
    expect(ics).toContain('DESCRIPTION:Five quiet minutes with yourself.\\nhttps://aura.example/')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(() => buildReminderIcs({ time: '25:00', url: 'x' })).toThrow()
  })
})

describe('safe harbor', () => {
  it('recognises crisis language in English and Chinese', () => {
    for (const text of [
      'I want to die',
      'sometimes I think about ending it all',
      'I keep wanting to hurt myself',
      'everyone would be better off without me',
      '我真的不想活了',
      '最近总是想死',
    ]) {
      expect(detectCrisisLanguage(text), text).toBe(true)
    }
  })

  it('stays quiet for everyday hyperbole', () => {
    for (const text of [
      'I could kill for a coffee',
      'this deadline is killing me',
      'dying to see the new film',
      '今天累死了',
      'my phone died',
    ]) {
      expect(detectCrisisLanguage(text), text).toBe(false)
    }
  })
})

describe('themes', () => {
  it('falls back to Washi when a Plus theme is no longer unlocked', () => {
    expect(resolveTheme('matcha', true).id).toBe('matcha')
    expect(resolveTheme('matcha', false).id).toBe('washi')
    expect(resolveTheme('unknown', true).id).toBe('washi')
  })
})
