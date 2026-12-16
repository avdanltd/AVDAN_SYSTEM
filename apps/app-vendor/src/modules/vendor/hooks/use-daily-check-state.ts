import { create } from 'zustand'
import * as SecureStore from 'expo-secure-store'

import { CHECK_ITEMS } from '../lib/daily-check-items'

/**
 * The API has no partial-tick endpoint (it only accepts all eight on confirm), so a half-finished
 * check lives on the device, keyed by vendor and Lagos calendar day (the day the server uses to
 * decide when the check is due). A new day, or another vendor, starts clean.
 */
const KEY_PREFIX = 'avdan_vendor_daily_ticks'
const LAGOS_OFFSET_MS = 60 * 60 * 1000 // Africa/Lagos is UTC+1 all year (no DST).
const VALID_KEYS = new Set(CHECK_ITEMS.map((i) => i.key))

export function lagosDay(now: number = Date.now()): string {
  return new Date(now + LAGOS_OFFSET_MS).toISOString().slice(0, 10)
}

/** SecureStore keys allow only alphanumerics, '.', '-' and '_'. */
export function dailyTicksKey(vendorId: string, now: number = Date.now()): string {
  return `${KEY_PREFIX}_${vendorId.replace(/[^A-Za-z0-9._-]/g, '')}_${lagosDay(now)}`
}

interface DailyCheckState {
  ticked: string[]
  /** Tucked into the strip under the header while the vendor visits a page the check links to. */
  minimised: boolean
  storageKey: string | null
  /** Load the ticks saved for this vendor today (or start empty). */
  hydrate: (vendorId: string) => Promise<void>
  toggle: (key: string) => void
  setMinimised: (v: boolean) => void
  /** After the server accepted the check (or a snooze): forget the day's ticks. */
  reset: () => void
}

/** Ticks live here so the sheet and the "Daily check · 3 of 8" strip always agree. */
export const useDailyCheckState = create<DailyCheckState>((set, get) => ({
  ticked: [],
  minimised: false,
  storageKey: null,
  hydrate: async (vendorId) => {
    const storageKey = dailyTicksKey(vendorId)
    if (get().storageKey === storageKey) return
    set({ storageKey, ticked: [] })
    try {
      const raw = await SecureStore.getItemAsync(storageKey)
      const parsed: unknown = raw ? JSON.parse(raw) : []
      const saved = Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === 'string' && VALID_KEYS.has(k)) : []
      // Ignore a stale read if the vendor ticked something while it was loading.
      if (get().storageKey === storageKey) set((s) => ({ ticked: Array.from(new Set([...saved, ...s.ticked])) }))
    } catch {
      // Storage is a convenience: a failed read just means the ticks start empty.
    }
  },
  toggle: (key) => {
    const { ticked, storageKey } = get()
    const next = ticked.includes(key) ? ticked.filter((k) => k !== key) : [...ticked, key]
    set({ ticked: next })
    if (storageKey) SecureStore.setItemAsync(storageKey, JSON.stringify(next)).catch(() => {})
  },
  setMinimised: (minimised) => set({ minimised }),
  reset: () => {
    const { storageKey } = get()
    set({ ticked: [], minimised: false })
    if (storageKey) SecureStore.deleteItemAsync(storageKey).catch(() => {})
  },
}))
