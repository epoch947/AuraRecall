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

describe('intentions in the sanctuary store', () => {
  it('adds, checks in and reports errors from the rules', async () => {
    const { useSanctuaryStore } = await import('./useSanctuaryStore')
    const store = useSanctuaryStore.getState()
    const now = new Date(2026, 11, 17, 12)
    expect(store.addIntention('Walk after lunch', 'self', now)).toBeNull()
    expect(useSanctuaryStore.getState().addIntention('walk after lunch', 'self', now)).toMatch(
      /already/,
    )
    const [intention] = useSanctuaryStore.getState().intentions
    useSanctuaryStore.getState().checkInIntention(intention.id, now)
    useSanctuaryStore.getState().checkInIntention(intention.id, now)
    expect(useSanctuaryStore.getState().intentions[0].checkIns).toEqual(['2026-12-17'])
  })

  it('never saves a coach suggestion until the person accepts it', async () => {
    const { useSanctuaryStore } = await import('./useSanctuaryStore')
    const { runClientTool } = await import('@/features/sanctuary/coach/tools')
    const before = useSanctuaryStore.getState().intentions
    const outcome = runClientTool(
      { id: 'p1', name: 'propose_intention', args: { text: 'Ten quiet minutes, three times' } },
      { echoes: [], now: new Date() },
    )
    expect(outcome.proposal).toEqual({ text: 'Ten quiet minutes, three times' })
    expect(useSanctuaryStore.getState().intentions).toBe(before)
  })

  it('upgrades saved data from before intentions existed', async () => {
    const { useSanctuaryStore, switchSanctuaryStoreIdentity } = await import('./useSanctuaryStore')
    entries.set(
      'aura-sanctuary:user_old',
      JSON.stringify({
        state: { capsules: [], themeId: 'sakura', reminderTime: '21:00', vaultSyncedAt: null },
        version: 1,
      }),
    )
    await switchSanctuaryStoreIdentity('user_old')
    expect(useSanctuaryStore.getState()).toMatchObject({ themeId: 'sakura', intentions: [] })
  })
})
