import { Redirect, useRouter } from 'expo-router'

import { RegisterFlow } from '@/modules/auth/components/register-flow'
import { useSession } from '@avdan/mobile'

export default function RegisterScreen() {
  const { isAuthenticated } = useSession()
  const router = useRouter()

  if (isAuthenticated) {
    return <Redirect href="/" />
  }

  return <RegisterFlow onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
}
