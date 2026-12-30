import { create, type StoreApi, type UseBoundStore } from 'zustand'
import * as SecureStore from 'expo-secure-store'
import { useAuthStore } from '@avdan/mobile'

import { savedService, type SavedKind } from '../services/saved.service'

export interface DeviceList {
  ids: string[]
  hydrated: boolean
  has: (id: string) => boolean
  /** Returns true when the id is saved after the toggle. */
  toggle: (id: string) => boolean
  remove: (id: string) => void
  /** Replace the whole list (used when the account's list is loaded or cleared). */
  replace: (ids: string[]) => void
  hydrate: () => Promise<void>
}

/**
 * A list of ids kept on this device as the local copy, and mirrored to the account while a customer
 * is signed in (`useSyncSavedLists` loads it at sign-in), so the website and the app show the same
 * lists. Nothing here is private beyond product/store ids.
 */
export function createDeviceList(storageKey: string, kind: SavedKind): UseBoundStore<StoreApi<DeviceList>> {
  const mirror = (id: string, nowSaved: boolean) => {
    const user = useAuthStore.getState().user
    if (user?.role !== 'customer') return
    const call = nowSaved ? savedService.save(kind, id) : savedService.unsave(kind, id)
    call.catch(() => {}) // the device copy already changed; the next sign-in merges any miss
  }
  const save = (ids: string[]) => {
    SecureStore.setItemAsync(storageKey, JSON.stringify(ids)).catch(() => {})
  }
  return create<DeviceList>((set, get) => ({
    ids: [],
    hydrated: false,
    has: (id) => get().ids.includes(id),
    toggle: (id) => {
      const saved = get().ids.includes(id)
      const ids = saved ? get().ids.filter((x) => x !== id) : [id, ...get().ids]
      set({ ids })
      save(ids)
      mirror(id, !saved)
      return !saved
    },
    remove: (id) => {
      const ids = get().ids.filter((x) => x !== id)
      set({ ids })
      save(ids)
      mirror(id, false)
    },
    replace: (ids) => {
      set({ ids })
      save(ids)
    },
    hydrate: async () => {
      try {
        const raw = await SecureStore.getItemAsync(storageKey)
        if (raw) {
          const parsed: unknown = JSON.parse(raw)
          if (Array.isArray(parsed)) set({ ids: parsed.filter((x): x is string => typeof x === 'string') })
        }
      } catch {
        // Unreadable list: start empty rather than block launch.
      } finally {
        set({ hydrated: true })
      }
    },
  }))
}
