import { useCallback, useState } from 'react'
import { useRouter } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { apiClient, authService, secureStorage, useAuthStore, useSessionNotice } from '@avdan/mobile'

import { riderService } from '@/modules/rider/services/rider.service'
import { stopLocationUpdates } from '../lib/stop-location'

/**
 * Signs out. The server calls are best-effort so being offline never traps a rider in the app:
 * go offline (no new assignments), detach push, revoke the refresh token, then clear the device.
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
      await riderService.setAvailability(false).catch(() => undefined)
      await stopLocationUpdates()
      await authService.clearPushToken().catch(() => undefined)
      // Mobile has no cookie: the refresh token goes in the body so the server can revoke it.
      const { refreshToken } = await secureStorage.getTokens()
      await apiClient.post('/auth/logout', { refresh_token: refreshToken }).catch(() => undefined)
    } finally {
      await secureStorage.clear()
      // Leaving on purpose is not a "session ended" event, even if a 401 raced the sign-out.
      useSessionNotice.getState().setSessionEnded(false)
      clearUser()
      queryClient.clear()
      setBusy(false)
      router.replace('/login')
    }
  }, [busy, clearUser, queryClient, router])

  return { signOut, busy }
}
