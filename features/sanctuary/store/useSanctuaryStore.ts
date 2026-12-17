import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { switchPersistedStore } from '@/features/identity/lib/persistedIdentity'
import type { Capsule } from '@/features/sanctuary/lib/capsules'
import { addIntention, checkIn, uncheck, type Intention } from '@/features/sanctuary/lib/intentions'

interface SanctuaryState {
  capsules: Capsule[]
  themeId: string
  reminderTime: string
  vaultSyncedAt: string | null
  intentions: Intention[]
  /** Returns an error message, or null when added. */
  addIntention: (text: string, source: Intention['source'], now?: Date) => string | null
  checkInIntention: (id: string, day?: Date) => void
  uncheckIntention: (id: string, day?: Date) => void
  removeIntention: (id: string) => void
  addCapsule: (capsule: Omit<Capsule, 'id' | 'createdAt' | 'openedAt'>) => void
  openCapsule: (id: string) => void
  removeCapsule: (id: string) => void
  replaceCapsules: (capsules: Capsule[]) => void
  setTheme: (id: string) => void
  setReminderTime: (time: string) => void
  setVaultSyncedAt: (at: string | null) => void
}

const defaults = {
  capsules: [] as Capsule[],
  themeId: 'washi',
  reminderTime: '21:00',
  vaultSyncedAt: null,
  intentions: [] as Intention[],
}

function storageName(authSubject: string | null) {
  return `aura-sanctuary:${authSubject ?? 'signed-out'}`
}

export const useSanctuaryStore = create<SanctuaryState>()(
  persist(
    (set, get) => ({
      ...defaults,
      addIntention: (text, source, now = new Date()) => {
        const result = addIntention(get().intentions, text, now, source)
        if (!result.error) set({ intentions: result.list })
        return result.error
      },
      checkInIntention: (id, day = new Date()) =>
        set((s) => ({ intentions: checkIn(s.intentions, id, day) })),
      uncheckIntention: (id, day = new Date()) =>
        set((s) => ({ intentions: uncheck(s.intentions, id, day) })),
      removeIntention: (id) =>
        set((s) => ({ intentions: s.intentions.filter((i) => i.id !== id) })),
      addCapsule: (capsule) =>
        set((s) => ({
          capsules: [
            ...s.capsules,
            {
              ...capsule,
              id: crypto.randomUUID(),
              createdAt: new Date().toISOString(),
              openedAt: null,
            },
          ],
        })),
      openCapsule: (id) =>
        set((s) => ({
          capsules: s.capsules.map((c) =>
            c.id === id ? { ...c, openedAt: new Date().toISOString() } : c,
          ),
        })),
      removeCapsule: (id) => set((s) => ({ capsules: s.capsules.filter((c) => c.id !== id) })),
      replaceCapsules: (capsules) => set({ capsules }),
      setTheme: (themeId) => set({ themeId }),
      setReminderTime: (reminderTime) => set({ reminderTime }),
      setVaultSyncedAt: (vaultSyncedAt) => set({ vaultSyncedAt }),
    }),
    {
      name: storageName(null),
      // v2 adds weekly intentions.
      version: 2,
      migrate: (persisted) =>
        ({ intentions: [], ...(persisted as object) }) as unknown as SanctuaryState,
      storage: createJSONStorage(() => localStorage),
    },
  ),
)

export async function switchSanctuaryStoreIdentity(authSubject: string | null): Promise<void> {
  await switchPersistedStore(useSanctuaryStore, storageName(authSubject), { ...defaults })
}
