import { create } from 'zustand'

export interface GuestPrompt {
  title: string
  text: string
}

interface AuthIntentState {
  prompt: GuestPrompt | null
  /** Where to return after signing in or creating an account. */
  returnTo: string | null
  /** The action the guest tried (save, follow, ...). Run at most once after sign-in. */
  pending: (() => void) | null
  open: (prompt: GuestPrompt, returnTo: string, pending: (() => void) | null) => void
  dismiss: () => void
  /** Called by the auth flow on success: returns the route to go back to and runs the deferred action once. */
  consume: () => { returnTo: string | null; run: (() => void) | null }
  /** Forget the intent (user cancelled or signed out). */
  clear: () => void
}

export const useAuthIntent = create<AuthIntentState>((set, get) => ({
  prompt: null,
  returnTo: null,
  pending: null,
  open: (prompt, returnTo, pending) => set({ prompt, returnTo, pending }),
  dismiss: () => set({ prompt: null }),
  consume: () => {
    const { returnTo, pending } = get()
    // Cleared before returning so a second call (double navigation, remount) cannot re-run it.
    set({ prompt: null, returnTo: null, pending: null })
    return { returnTo, run: pending }
  },
  clear: () => set({ prompt: null, returnTo: null, pending: null }),
}))
