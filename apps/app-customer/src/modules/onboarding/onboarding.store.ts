import * as SecureStore from 'expo-secure-store'
import { create } from 'zustand'

// Device-local, not account-bound: the intro is about the app, so it shows once per install even
// for a customer who signs in later. Kept in the secure store like the rest of the device flags.
const KEY = 'avdan_onboarding_seen'

interface OnboardingState {
  /** null until read from storage. */
  seen: boolean | null
  hydrate: (alreadyKnowsApp: boolean) => Promise<void>
  complete: () => void
}

export const useOnboarding = create<OnboardingState>((set) => ({
  seen: null,
  // `alreadyKnowsApp` is true when a session exists: an existing customer updating the app skips
  // the intro rather than seeing it on their next launch.
  hydrate: async (alreadyKnowsApp) => {
    try {
      const stored = await SecureStore.getItemAsync(KEY)
      if (stored === '1') return set({ seen: true })
      if (alreadyKnowsApp) {
        await SecureStore.setItemAsync(KEY, '1').catch(() => {})
        return set({ seen: true })
      }
      set({ seen: false })
    } catch {
      // Storage unreadable: never block the app behind the intro.
      set({ seen: true })
    }
  },
  complete: () => {
    set({ seen: true })
    SecureStore.setItemAsync(KEY, '1').catch(() => {})
  },
}))
