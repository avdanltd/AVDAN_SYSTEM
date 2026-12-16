import { Redirect } from 'expo-router'
import { useSession } from '@avdan/mobile'

import { LoginScreen } from '@/modules/auth/components/login-screen'

export default function LoginRoute() {
  const { isAuthenticated } = useSession()
  if (isAuthenticated) return <Redirect href="/" />
  return <LoginScreen />
}
