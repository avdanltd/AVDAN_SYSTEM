import { useCallback, useState } from 'react'
import { useRouter } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { authService, secureStorage, useAuthStore } from '@avdan/mobile'

import { useAuthNotice } from '@/modules/auth/store/auth-notice.store'
import { useGateStore } from '../store/gate.store'

/**
 * Signs out. Always works: not a mutation (so the suspended-store write lock cannot stop it),
 * and the two server calls are best-effort, so being offline or suspended never traps a vendor
 * in the app. Local tokens, the signed-in user and every cached query are cleared regardless.
 */
export function useSignOut() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const clearUser = useAuthStore((s) => s.clearUser)
  const [busy, setBusy] = useState(false)

  const signOut = useCallback(async () => {
    if (busy) return
    setBusy(true)
    try {
      // Before the token is dropped, so this device stops receiving this store's pushes.
      await authService.clearPushToken().catch(() => undefined)
      await authService.logout().catch(() => undefined)
    } finally {
      await secureStorage.clear()
      useGateStore.getState().setReadOnly(false)
      // Leaving on purpose is not a "session ended" event, even if a 401 raced the sign-out.
      useAuthNotice.getState().setSessionEnded(false)
      clearUser()
      queryClient.clear()
      setBusy(false)
      router.replace('/login')
    }
  }, [busy, clearUser, queryClient, router])

  return { signOut, busy }
}
