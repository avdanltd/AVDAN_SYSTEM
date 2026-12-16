import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'

/** Same key the earlier banner used, so a vendor's saved choice carries over. */
export const ALERT_SOUND_KEY = 'avdan_vendor_order_sound'

interface AlertSoundState {
  on: boolean
  hydrate: () => void
  toggle: () => void
}

/**
 * The new-order chime preference, shared by every place that shows or toggles it (the alert
 * cards, Profile's "New order sound" row). One source of truth, kept on this device.
 */
export const useAlertSound = create<AlertSoundState>((set, get) => ({
  on: true,
  hydrate: () => {
    SecureStore.getItemAsync(ALERT_SOUND_KEY)
      .then((v) => set({ on: v !== 'off' }))
      .catch(() => undefined)
  },
  toggle: () => {
    const next = !get().on
    set({ on: next })
    SecureStore.setItemAsync(ALERT_SOUND_KEY, next ? 'on' : 'off').catch(() => undefined)
  },
}))
