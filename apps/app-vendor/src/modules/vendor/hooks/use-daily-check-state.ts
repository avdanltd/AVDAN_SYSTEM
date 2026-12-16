import { create } from 'zustand'

interface DailyCheckState {
  ticked: string[]
  /** Tucked into the strip under the header while the vendor visits a page the check links to. */
  minimised: boolean
  toggle: (key: string) => void
  setMinimised: (v: boolean) => void
  reset: () => void
}

/** Ticks live here so the sheet and the "Daily check · 3 of 8" strip always agree. */
export const useDailyCheckState = create<DailyCheckState>((set) => ({
  ticked: [],
  minimised: false,
  toggle: (key) => set((s) => ({ ticked: s.ticked.includes(key) ? s.ticked.filter((k) => k !== key) : [...s.ticked, key] })),
  setMinimised: (minimised) => set({ minimised }),
  reset: () => set({ ticked: [], minimised: false }),
}))
