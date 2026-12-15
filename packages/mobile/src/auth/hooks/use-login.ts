import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'expo-router'

import { toast } from '../../lib/toast'
import { secureStorage } from '../../lib/secure-storage'
import { authService, type LoginPayload, type LoginResponse } from '../services/auth.service'
import { useAuthStore } from '../store/auth.store'

/** What happens once the API has said yes, by password or by emailed code: keep the tokens,
 *  load the profile, refresh every query and go home. */
export function useStartSession() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)
  const router = useRouter()

  return async (data: LoginResponse) => {
    if (data.access_token && data.refresh_token) {
      await secureStorage.setTokens(data.access_token, data.refresh_token)
    }
    try {
      const user = await authService.getMe()
      setUser(user)
      await queryClient.invalidateQueries()
      router.replace('/')
    } catch {
      router.replace('/')
    }
  }
}

export function useLogin() {
  const startSession = useStartSession()

  return useMutation({
    mutationFn: (payload: LoginPayload) => authService.login(payload),
    onSuccess: startSession,
    onError: (error: Error) => {
      toast.error(error.message)
    },
  })
}
