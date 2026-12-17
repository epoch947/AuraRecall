import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

const entries = new Map<string, string>()
beforeAll(() => {
  vi.stubGlobal('localStorage', {
    get length() {
      return entries.size
    },
    clear: () => entries.clear(),
    getItem: (key: string) => entries.get(key) ?? null,
    key: (index: number) => [...entries.keys()][index] ?? null,
    removeItem: (key: string) => entries.delete(key),
    setItem: (key: string, value: string) => entries.set(key, value),
  } satisfies Storage)
})
afterAll(() => vi.unstubAllGlobals())

const saved = (key: string) => JSON.parse(entries.get(key) ?? 'null')?.state

describe('switching accounts on a shared browser', () => {
  it('keeps each journal archive and leaves no draft behind', async () => {
    const { useRitualStore, switchRitualStoreIdentity } =
      await import('@/features/journal/store/useRitualStore')
    entries.set(
      'aura-recall-echoes:user_a',
      JSON.stringify({ state: { pastEchoes: [{ id: 'a1' }] }, version: 1 }),
    )
    await switchRitualStoreIdentity('user_a')
    useRitualStore.setState({ phase: 'CINEMA', moodText: 'private draft' })

    await switchRitualStoreIdentity('user_b')
    expect(useRitualStore.getState()).toMatchObject({
      phase: 'ENTRY',
      moodText: '',
      pastEchoes: [],
    })
    expect(saved('aura-recall-echoes:user_a').pastEchoes).toEqual([{ id: 'a1' }])

    await switchRitualStoreIdentity('user_a')
    expect(useRitualStore.getState().pastEchoes).toEqual([{ id: 'a1' }])
  })

  it('keeps each sanctuary (capsules, theme) separate', async () => {
    const { useSanctuaryStore, switchSanctuaryStoreIdentity } =
      await import('@/features/sanctuary/store/useSanctuaryStore')
    await switchSanctuaryStoreIdentity('user_a')
    useSanctuaryStore.getState().setTheme('matcha')
    useSanctuaryStore
      .getState()
      .addCapsule({ title: 'Dear me', body: 'hi', openAt: '2027-01-01T00:00:00Z', color: '#ccc' })

    await switchSanctuaryStoreIdentity(null)
    expect(useSanctuaryStore.getState()).toMatchObject({ themeId: 'washi', capsules: [] })
    expect(saved('aura-sanctuary:user_a')).toMatchObject({ themeId: 'matcha' })
    expect(saved('aura-sanctuary:user_a').capsules).toHaveLength(1)

    await switchSanctuaryStoreIdentity('user_a')
    expect(useSanctuaryStore.getState().themeId).toBe('matcha')
    expect(useSanctuaryStore.getState().capsules).toHaveLength(1)
  })
})
