'use client'

import { useEffect } from 'react'
import { authService } from '@/modules/auth/services/auth.service'
import { useAuthStore } from '@/modules/auth/store/auth.store'
import { syncSavedLists } from '@/modules/saved/sync'

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const setUser = useAuthStore((s) => s.setUser)

  useEffect(() => {
    if (!user) {
      authService.getMe().then(setUser).catch(() => {})
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Once we know a customer is signed in, their wishlist and followed stores come from the account.
  const customerId = user?.role === 'customer' ? user.id : null
  useEffect(() => {
    if (customerId) syncSavedLists().catch(() => {})
  }, [customerId])

  return <>{children}</>
}
