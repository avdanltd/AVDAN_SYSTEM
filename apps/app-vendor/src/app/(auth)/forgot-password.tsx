import { Redirect, useRouter } from 'expo-router'
import { useSession } from '@avdan/mobile'

import { ForgotFlow } from '@/modules/auth/components/forgot-flow'

export default function ForgotPasswordRoute() {
  const router = useRouter()
  const { isAuthenticated } = useSession()
  // A signed-in user has no use for password recovery: send them into the app.
  if (isAuthenticated) return <Redirect href="/" />
  const toSignIn = () => (router.canGoBack() ? router.back() : router.replace('/login'))
  return <ForgotFlow onBack={toSignIn} onSignIn={() => router.replace('/login')} />
}
