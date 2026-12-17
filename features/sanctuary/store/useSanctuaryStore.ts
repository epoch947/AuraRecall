import { create } from 'zustand'
import { createJSONStorage, persist } from 'zustand/middleware'
import { switchPersistedStore } from '@/features/identity/lib/persistedIdentity'
import type { Capsule } from '@/features/sanctuary/lib/capsules'

interface SanctuaryState {
  capsules: Capsule[]
  themeId: string
  reminderTime: string
  vaultSyncedAt: string | null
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
}

function storageName(authSubject: string | null) {
  return `aura-sanctuary:${authSubject ?? 'signed-out'}`
}

export const useSanctuaryStore = create<SanctuaryState>()(
  persist(
    (set) => ({
      ...defaults,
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
      version: 1,
      storage: createJSONStorage(() => localStorage),
    },
  ),
)

export async function switchSanctuaryStoreIdentity(authSubject: string | null): Promise<void> {
  await switchPersistedStore(useSanctuaryStore, storageName(authSubject), { ...defaults })
}
