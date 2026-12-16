'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'

import { ForgotPasswordCard, toast } from '@avdan/ui'

import { ROUTES } from '@/config/routes'
import { authService } from '../services/auth.service'
import { AuthFrame } from './auth-frame'

export function ForgotPasswordPage() {
  const router = useRouter()

  return (
    <ForgotPasswordCard
      frame={({ title, subtitle, children }) => (
        <AuthFrame title={title} subtitle={subtitle}>
          {children}
        </AuthFrame>
      )}
      requestCode={async (email) => {
        await authService.requestCode(email, 'reset_password')
      }}
      verifyCode={async (email, code) => {
        const res = await authService.verifyCode({ email, purpose: 'reset_password', code })
        if (!res.grant) throw new Error('Could not verify that code. Please try again.')
        return res.grant
      }}
      resetPassword={async (email, grant, password) => {
        await authService.resetPasswordWithGrant({ email, grant, password })
      }}
      onDone={() => {
        toast.success('Password updated. Please sign in.')
        router.push(ROUTES.login)
      }}
      backSlot={
        <Link href={ROUTES.login} className="inline-flex min-h-11 items-center font-bold text-info hover:underline">
          Back to sign in
        </Link>
      }
    />
  )
}
