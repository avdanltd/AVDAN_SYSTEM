import { Redirect, useRouter } from 'expo-router'
import { useSession } from '@avdan/mobile'

import { useSignInFlow } from '@/modules/auth/store/sign-in-flow.store'

import { LoginScreen } from '@/modules/auth/components/login-screen'

export default function LoginRoute() {
  const { isAuthenticated } = useSession()
  const router = useRouter()
  const returning = useSignInFlow((s) => s.returning)
  if (isAuthenticated && !returning) return <Redirect href="/" />
  // Browsing is public: login is only ever reached from an in-app prompt, so Back must always work.
  return <LoginScreen onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
}
