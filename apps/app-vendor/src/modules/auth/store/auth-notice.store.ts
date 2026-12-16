import { create } from 'zustand'

/**
 * A notice to show on the sign-in screen: `sessionEnded` is raised when the server ended the
 * session (401 after a failed refresh). A successful sign-in clears it, so it never greets
 * someone who is already back in.
 */
export const useAuthNotice = create<{
  sessionEnded: boolean
  setSessionEnded: (v: boolean) => void
}>((set) => ({
  sessionEnded: false,
  setSessionEnded: (sessionEnded) => set({ sessionEnded }),
}))
