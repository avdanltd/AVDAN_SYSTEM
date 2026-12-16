import { create } from 'zustand'

/**
 * A notice for the sign-in screen: `sessionEnded` is raised when the server ended the session
 * (401 after a failed refresh). A successful sign-in or a deliberate sign-out clears it.
 */
export const useSessionNotice = create<{
  sessionEnded: boolean
  setSessionEnded: (v: boolean) => void
}>((set) => ({
  sessionEnded: false,
  setSessionEnded: (sessionEnded) => set({ sessionEnded }),
}))
