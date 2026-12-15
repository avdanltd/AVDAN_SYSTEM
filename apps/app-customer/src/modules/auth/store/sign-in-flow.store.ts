import { create } from 'zustand'

/**
 * True while a successful sign-in is returning the customer to where they started. The auth
 * routes redirect signed-in users to Home; without this flag that redirect would race the
 * return-to navigation and swallow it.
 */
export const useSignInFlow = create<{ returning: boolean; set: (v: boolean) => void }>((set) => ({
  returning: false,
  set: (returning) => set({ returning }),
}))
