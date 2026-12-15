import { create, type StoreApi, type UseBoundStore } from 'zustand'
import * as SecureStore from 'expo-secure-store'

export interface DeviceList {
  ids: string[]
  hydrated: boolean
  has: (id: string) => boolean
  /** Returns true when the id is saved after the toggle. */
  toggle: (id: string) => boolean
  remove: (id: string) => void
  hydrate: () => Promise<void>
}

/**
 * A list of ids kept on this device. Wishlist and followed stores have no account endpoint yet
 * (see HANDOFF_CUSTOMER_MOBILE.md), so they match web-customer: local now, synced later.
 * Keyed per signed-in-ness by the caller; nothing here is private beyond product/store ids.
 */
export function createDeviceList(storageKey: string): UseBoundStore<StoreApi<DeviceList>> {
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
      return !saved
    },
    remove: (id) => {
      const ids = get().ids.filter((x) => x !== id)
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
