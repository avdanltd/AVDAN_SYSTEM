import { Redirect, useRouter } from 'expo-router'
import { useSession } from '@avdan/mobile'

import { ForgotFlow } from '@/modules/auth/components/forgot-flow'

export default function ForgotPasswordRoute() {
  // A signed-in user has no use for password recovery: send them into the app.
  const { isAuthenticated } = useSession()
  const router = useRouter()
  if (isAuthenticated) return <Redirect href="/" />
  const back = () => (router.canGoBack() ? router.back() : router.replace('/login'))
  return <ForgotFlow onBack={back} onSignIn={() => router.replace('/login')} />
}
