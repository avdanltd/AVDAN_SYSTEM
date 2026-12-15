import { Redirect } from 'expo-router'
import { ForgotPasswordScreen, useSession } from '@avdan/mobile'

export default function ForgotPasswordRoute() {
  // A signed-in user has no use for password recovery: send them into the app.
  const { isAuthenticated } = useSession()
  if (isAuthenticated) return <Redirect href="/" />
  return <ForgotPasswordScreen />
}
