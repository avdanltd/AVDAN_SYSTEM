import { Redirect, useRouter } from 'expo-router'
import { useSession } from '@avdan/mobile'

import { RegisterFlow } from '@/modules/auth/components/register-flow'
import { useSignInFlow } from '@/modules/auth/store/sign-in-flow.store'

export default function RegisterScreen() {
  const { isAuthenticated } = useSession()
  const router = useRouter()
  const returning = useSignInFlow((s) => s.returning)
  if (isAuthenticated && !returning) return <Redirect href="/" />
  return <RegisterFlow onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
}
