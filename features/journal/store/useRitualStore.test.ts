import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

let useRitualStore: (typeof import('./useRitualStore'))['useRitualStore']

beforeAll(async () => {
  const entries = new Map<string, string>()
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
  const storeModule = await import('./useRitualStore')
  useRitualStore = storeModule.useRitualStore
})

afterAll(() => vi.unstubAllGlobals())

const weather = {
  description: 'Soft Drizzle',
  code: 'rain' as const,
  temperatureC: 12,
  apparentTemperatureC: 10,
  windSpeedKmh: 18,
  isDay: false,
  observedAt: '2026-08-18T03:00:00.000Z',
}

const echo = {
  imageUrl: 'https://example.com/echo.png',
  insight: 'What would you carry forward?',
  semanticColor: '#8A9A7B',
}

describe('ritual navigation', () => {
  beforeEach(() => {
    useRitualStore.setState({
      phase: 'SAMPLING',
      moodText: 'A draft that should remain intact.',
      moodColor: 'hsl(185, 20%, 74%)',
      weatherData: weather,
      echoData: echo,
      zenCompleted: true,
    })
  })

  it('leaves the ritual without discarding the current draft', () => {
    useRitualStore.getState().leaveRitual()

    const state = useRitualStore.getState()
    expect(state.phase).toBe('ENTRY')
    expect(state.moodText).toBe('A draft that should remain intact.')
    expect(state.weatherData).toEqual(weather)
    expect(state.zenCompleted).toBe(true)
  })

  it('returns from a failed generation to writing without stale echo data', () => {
    useRitualStore.setState({ phase: 'VIZ_LAB' })
    useRitualStore.getState().returnToWriting()

    const state = useRitualStore.getState()
    expect(state.phase).toBe('SAMPLING')
    expect(state.moodText).toBe('A draft that should remain intact.')
    expect(state.weatherData).toEqual(weather)
    expect(state.echoData).toBeNull()
  })
})

describe('sanctuary integration', () => {
  beforeEach(() => {
    useRitualStore.setState({ pastEchoes: [] })
    useRitualStore.getState().resetRitual()
  })

  it('starts a ritual from a prompt and records the prompt and voice mode on the saved echo', () => {
    const store = useRitualStore.getState()
    store.startWithPrompt({ id: 'still-water:0', text: 'What did your body know today?' })
    expect(useRitualStore.getState().phase).toBe('ZEN_TIMER')

    store.markZenCompleted()
    store.setEntryMode('voice')
    store.setMoodText('My shoulders knew before I did.')
    store.setEchoData(echo)
    store.saveAndReset()

    const [saved] = useRitualStore.getState().pastEchoes
    expect(saved).toMatchObject({ promptId: 'still-water:0', mode: 'voice' })
    expect(useRitualStore.getState().activePrompt).toBeNull()
    expect(useRitualStore.getState().entryMode).toBe('text')
  })

  it('imports archives without duplicating existing echoes', () => {
    const record = {
      id: 'a',
      createdAt: '2026-01-01T00:00:00Z',
      originalText: 'x',
      semanticColor: '#ccc',
      weather: 'Clear',
      imageUrl: null,
      insight: 'q',
    }
    expect(useRitualStore.getState().importEchoes([record])).toBe(1)
    expect(useRitualStore.getState().importEchoes([record, { ...record, id: 'b' }])).toBe(1)
    expect(useRitualStore.getState().pastEchoes.map((e) => e.id)).toEqual(['a', 'b'])
  })
})

describe('identity switching', () => {
  const stored = (subject: string) =>
    JSON.parse(localStorage.getItem(`aura-recall-echoes:${subject}`) ?? 'null')?.state?.pastEchoes
  const record = (id: string) => ({
    id,
    createdAt: '2026-12-01T00:00:00.000Z',
    originalText: 'kept',
    semanticColor: '#8A9A7B',
    weather: 'Clear',
    imageUrl: null,
    insight: 'Still here',
  })

  it('never overwrites the archive it is leaving or the one it is loading', async () => {
    const { switchRitualStoreIdentity } = await import('./useRitualStore')
    localStorage.setItem(
      'aura-recall-echoes:user_a',
      JSON.stringify({ state: { pastEchoes: [record('a1')] }, version: 1 }),
    )
    localStorage.setItem(
      'aura-recall-echoes:signed-out',
      JSON.stringify({ state: { pastEchoes: [record('s1')] }, version: 1 }),
    )

    await switchRitualStoreIdentity(null)
    expect(useRitualStore.getState().pastEchoes.map((e) => e.id)).toEqual(['s1'])

    await switchRitualStoreIdentity('user_a')
    expect(useRitualStore.getState().pastEchoes.map((e) => e.id)).toEqual(['a1'])

    await switchRitualStoreIdentity(null)
    expect(stored('user_a').map((e: { id: string }) => e.id)).toEqual(['a1'])
    expect(useRitualStore.getState().pastEchoes.map((e) => e.id)).toEqual(['s1'])
  })
})
