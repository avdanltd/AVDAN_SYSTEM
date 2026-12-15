import { useCallback } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useRouter, type Href } from 'expo-router'
import { authService, secureStorage, useAuthStore, type LoginResponse } from '@avdan/mobile'

import { useAuthIntent } from '@/modules/shop/store/auth-intent.store'
import { useSignInFlow } from '../store/sign-in-flow.store'

/**
 * What happens once the API has accepted a password or an emailed code: keep the tokens, load the
 * profile, refresh every query, then return the customer to where they started and run the one
 * deferred action (save, follow, add to cart) they had tried as a guest.
 *
 * Same steps as the shared `useStartSession`, except the destination: that one always replaces
 * with Home, which would throw away the screen the guest was on.
 */
export function useFinishSignIn() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)
  const router = useRouter()

  return useCallback(
    async (data: LoginResponse) => {
      if (data.access_token && data.refresh_token) {
        await secureStorage.setTokens(data.access_token, data.refresh_token)
      }
      useSignInFlow.getState().set(true)
      let user: Awaited<ReturnType<typeof authService.getMe>> | null = null
      try {
        user = await authService.getMe()
      } catch {
        // Tokens are stored; the next request re-reads the profile. Do not strand the customer here.
      }
      // consume() clears the intent first, so the action can only ever run once.
      const { returnTo, run } = useAuthIntent.getState().consume()
      if (returnTo) router.dismissTo(returnTo as Href)
      else if (router.canGoBack()) router.back()
      else router.replace('/')
      // Mark the session only after navigating, so the auth routes' signed-in redirect cannot race it.
      if (user) setUser(user)
      await queryClient.invalidateQueries()
      if (run) setTimeout(run, 0)
      setTimeout(() => useSignInFlow.getState().set(false), 600)
    },
    [queryClient, setUser, router],
  )
}
