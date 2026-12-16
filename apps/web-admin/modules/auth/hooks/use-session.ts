import { useAuthStore } from '../store/auth.store'

export function useSession() {
  const user = useAuthStore((s) => s.user)
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated)
  return { user, isAuthenticated, role: user?.role ?? null }
}

/** Support can look at everything it can open, but only admin changes things. False until the
 *  session has loaded, so admin-only controls never flash for support. */
export function useIsAdmin(): boolean {
  return useAuthStore((s) => s.user?.role === 'admin')
}
