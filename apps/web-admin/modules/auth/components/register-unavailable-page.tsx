'use client'

import { StateView } from '@avdan/ui'
import { ROUTES } from '@/config/routes'
import { AuthFrame } from './auth-frame'

/** There is no public sign-up for staff. */
export function RegisterUnavailablePage() {
  return (
    <AuthFrame title="Staff registration is unavailable">
      <StateView
        art="lock"
        title="Access is by invitation"
        message="Ask an administrator to send an invitation to your work email."
        action={{ label: 'Back to sign in', href: ROUTES.login }}
      />
    </AuthFrame>
  )
}
