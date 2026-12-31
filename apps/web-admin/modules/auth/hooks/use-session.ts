import { useAuthStore } from '../store/auth.store'

export function useSession() {
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return { user, isAuthenticated, role: user?.role ?? null }
}

/** True when the signed-in role holds at least one of these permissions (the list comes from the
 *  API with the session). False until the session has loaded, so a control never flashes for a role
 *  that cannot use it. Hiding is a courtesy: the API refuses the action either way. */
export function useCan(...permissions: string[]): boolean {
  return useAuthStore((s) => permissions.some((p) => s.user?.permissions?.includes(p) ?? false))
}
