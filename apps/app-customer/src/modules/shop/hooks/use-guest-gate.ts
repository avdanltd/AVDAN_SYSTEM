import { useCallback } from 'react'
import { usePathname } from 'expo-router'
import { useSession } from '@avdan/mobile'

import { useAuthIntent, type GuestPrompt } from '../store/auth-intent.store'

/**
 * Browsing and the cart stay open to guests; saving, following, buying and tracking need an
 * account. `gate(prompt, action)` runs `action` straight away when signed in, otherwise opens
 * the guest sheet and keeps `action` to run once after sign-in returns here.
 */
export function useGuestGate() {
  const { isAuthenticated } = useSession()
  const pathname = usePathname()
  const open = useAuthIntent((s) => s.open)
  return useCallback(
    (prompt: GuestPrompt, action: () => void) => {
      if (isAuthenticated) {
        action()
        return
      }
      open(prompt, pathname, action)
    },
    [isAuthenticated, open, pathname],
  )
}
