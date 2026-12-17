interface PersistedStore<T> {
  setState: (partial: Partial<T>) => void
  persist: {
    setOptions: (options: { name: string }) => void
    rehydrate: () => Promise<void> | void
  }
}

function readStoredState(name: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(name) ?? 'null')
    return parsed && typeof parsed.state === 'object' && parsed.state ? parsed.state : null
  } catch {
    return null
  }
}

/**
 * Points a persisted Zustand store at another account's storage key.
 *
 * `persist` writes to the current key on every `setState`, so the key must move
 * before any reset: resetting first would overwrite the archive being left.
 * After loading, any field the new account has not stored is reset, so nothing
 * from the previous account lingers in memory.
 */
export async function switchPersistedStore<T extends object>(
  store: PersistedStore<T>,
  name: string,
  reset: T,
): Promise<void> {
  store.persist.setOptions({ name })
  const stored = readStoredState(name)
  await store.persist.rehydrate()
  const fresh = Object.entries(reset).filter(([key]) => !stored || !(key in stored))
  store.setState(Object.fromEntries(fresh) as Partial<T>)
}
