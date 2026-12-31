import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter, useSearchParams } from 'next/navigation'

import { isStaffRole } from '@avdan/types'

import { authService, type LoginPayload } from '../services/auth.service'
import { useAuthStore } from '../store/auth.store'

/** What happens once the API has said yes, by password or by emailed code. */
function useFinishLogin() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)
  const router = useRouter()
  const from = useSearchParams().get('from')

  return async () => {
    // Back to the page that sent them here; only ever a path on this site.
    const go = () => router.push(from && from.startsWith('/') && !from.startsWith('//') ? from : '/')
    try {
      const user = await authService.getMe()
      if (!isStaffRole(user.role)) {
        // A full load lets the proxy clear the cookies and explain why.
        window.location.assign('/')
        return
      }
      setUser(user)
      await queryClient.invalidateQueries()
      go()
    } catch {
      go()
    }
  }
}

export function useLogin() {
  const finish = useFinishLogin()

  return useMutation({
    mutationFn: (payload: LoginPayload) => authService.login(payload),
    onSuccess: finish,
  })
}

/** Sign in with a code emailed to the account: verifying the code starts the session. */
export function useCodeLogin() {
  const finish = useFinishLogin()

  return useMutation({
    mutationFn: (payload: { email: string; code: string }) =>
      authService.verifyCode({ ...payload, purpose: 'login' }),
    onSuccess: finish,
  })
}
