import { markSigningOut } from '@avdan/ui/lib/sign-out'
import { useMutation, useQueryClient } from '@tanstack/react-query'

import { authService } from '../services/auth.service'
import { useAuthStore } from '../store/auth.store'

export function useLogout() {
  const queryClient = useQueryClient()
  const clearUser = useAuthStore((s) => s.clearUser)

  return useMutation({
    mutationFn: () => {
      markSigningOut()
      return authService.logout()
    },
    onSettled: () => {
      clearUser()
      queryClient.clear()
      // A full navigation, so the signing-out flag and any cached state are dropped with the page.
      window.location.assign('/login')
    },
  })
}
