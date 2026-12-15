import { ApiClientError, useAuthStore } from '@avdan/mobile'
import { create } from 'zustand'

interface SystemState {
  /** The API answered 503: the service is down for maintenance. */
  maintenance: boolean
  /** The API answered 426: this build is too old to talk to it. */
  updateRequired: boolean
  /** A signed-in request was refused and the refresh token could not rescue it. */
  sessionExpired: boolean
  set: (patch: Partial<Pick<SystemState, 'maintenance' | 'updateRequired' | 'sessionExpired'>>) => void
}

export const useSystem = create<SystemState>((set) => ({
  maintenance: false,
  updateRequired: false,
  sessionExpired: false,
  set: (patch) => set(patch),
}))

/** Wired to the QueryClient's query and mutation caches: reads only real API statuses. */
export function reportApiFailure(error: unknown): void {
  if (!(error instanceof ApiClientError)) return
  if (error.status === 503) useSystem.getState().set({ maintenance: true })
  else if (error.status === 426) useSystem.getState().set({ updateRequired: true })
}

/**
 * Wired to the API client's 401 hook (tokens are already cleared by then). A guest has nothing
 * to lose and the per-screen gates already prompt them; a signed-in customer is signed out in
 * the store and asked to sign in again, back to the screen they were on.
 */
export function handleSessionExpired(): void {
  const auth = useAuthStore.getState()
  if (!auth.isAuthenticated) return
  auth.clearUser()
  useSystem.getState().set({ sessionExpired: true })
}
