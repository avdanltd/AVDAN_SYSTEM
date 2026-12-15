import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from '@avdan/ui'

import { authService, type LoginPayload } from '../services/auth.service'
import { useAuthStore } from '../store/auth.store'

// Where the auth gate sent the user from (?from=/checkout). Same-site paths only, so the
// param can't be used as an open redirect.
function postLoginPath(): string {
  const from = new URLSearchParams(window.location.search).get('from')
  return from && from.startsWith('/') && !from.startsWith('//') ? from : '/'
}

/** What happens once the API has said yes, by password or by emailed code. */
function useFinishLogin() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)
  const router = useRouter()

  return async () => {
    const go = () => router.push(postLoginPath())
    try {
      const user = await authService.getMe()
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
    onError: (error: Error) => {
      toast.error(error.message)
    },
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
