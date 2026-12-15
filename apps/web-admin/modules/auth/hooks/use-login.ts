import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { toast } from '@avdan/ui'

import { authService, type LoginPayload } from '../services/auth.service'
import { useAuthStore } from '../store/auth.store'

/** What happens once the API has said yes, by password or by emailed code. */
function useFinishLogin() {
  const queryClient = useQueryClient()
  const setUser = useAuthStore((s) => s.setUser)
  const router = useRouter()

  return async () => {
    const go = () => router.push('/')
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
