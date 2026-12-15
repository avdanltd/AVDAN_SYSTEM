import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'

const KEY = 'avdan_recent_searches'
const MAX = 8

interface RecentSearches {
  terms: string[]
  hydrated: boolean
  /** Newest first, no duplicates (case-insensitive), capped at 8. */
  add: (term: string) => void
  clear: () => void
  hydrate: () => Promise<void>
}

const save = (terms: string[]) => {
  SecureStore.setItemAsync(KEY, JSON.stringify(terms)).catch(() => {})
}

/** What the customer searched for on this device. Local only; nothing is sent anywhere. */
export const useRecentSearches = create<RecentSearches>((set, get) => ({
  terms: [],
  hydrated: false,
  add: (term) => {
    const clean = term.trim()
    if (clean.length < 2) return
    const terms = [clean, ...get().terms.filter((t) => t.toLowerCase() !== clean.toLowerCase())].slice(0, MAX)
    set({ terms })
    save(terms)
  },
  clear: () => {
    set({ terms: [] })
    save([])
  },
  hydrate: async () => {
    if (get().hydrated) return
    try {
      const raw = await SecureStore.getItemAsync(KEY)
      if (raw) {
        const parsed: unknown = JSON.parse(raw)
        if (Array.isArray(parsed)) set({ terms: parsed.filter((x): x is string => typeof x === 'string').slice(0, MAX) })
      }
    } catch {
      // Unreadable history: start empty.
    } finally {
      set({ hydrated: true })
    }
  },
}))
