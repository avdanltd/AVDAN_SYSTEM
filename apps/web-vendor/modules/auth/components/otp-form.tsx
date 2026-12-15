'use client'

import { useRouter } from 'next/navigation'
import { CodeEntry, toast } from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { authService } from '../services/auth.service'
import { AuthFrame } from './auth-frame'

interface OtpFormProps {
  userId: string
  email?: string
  onBack?: () => void
}

/**
 * Registration verification: the six-digit code emailed at sign-up. Paste, autofill, the numeric
 * keyboard and the resend cooldown come from the shared CodeEntry. Wrong and expired codes show
 * the API's own message.
 */
export function OtpForm({ userId, email, onBack }: OtpFormProps) {
  const router = useRouter()

  return (
    <AuthFrame title="Check your email" subtitle="Enter the six-digit code sent to your email address.">
      <CodeEntry
        email={email ?? ''}
        submitLabel="Verify account"
        onVerify={async (code) => {
          await authService.verifyOtp({ user_id: userId, otp: code })
          toast.success('Account created. Please sign in.')
          router.push(ROUTES.login)
        }}
        onResend={async () => {
          await authService.resendOtp(userId)
        }}
      />
      {onBack && (
        <button type="button" onClick={onBack} className="min-h-11 w-full text-center text-sm font-bold text-info hover:underline">
          Back to registration
        </button>
      )}
    </AuthFrame>
  )
}
