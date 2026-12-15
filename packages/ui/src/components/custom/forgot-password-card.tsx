'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'

import { Button } from '../ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card'
import { Input } from '../ui/input'
import { PasswordInput } from '../ui/password-input'
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '../forms/form'
import { Logo } from './logo'
import { CodeEntry } from './code-entry'

const emailSchema = z.object({ email: z.string().email('Enter a valid email address') })
const passwordSchema = z
  .object({
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirm: z.string(),
  })
  .refine((v) => v.password === v.confirm, { message: 'Passwords do not match', path: ['confirm'] })

export interface ForgotPasswordCardProps {
  /** Email a reset code. The answer is the same whether or not the address has an account. */
  requestCode: (email: string) => Promise<void>
  /** Check the code; resolves with the grant the next step presents with the new password. */
  verifyCode: (email: string, code: string) => Promise<string>
  resetPassword: (email: string, grant: string, password: string) => Promise<void>
  /** Called once the password is changed (usually: go to the sign-in page). */
  onDone: () => void
  /** Link back to the sign-in page. */
  backSlot: React.ReactNode
  /** Render inside the app's own auth layout (title, subtitle, content) instead of this card. */
  frame?: (props: { title: string; subtitle?: string; children: React.ReactNode }) => React.ReactNode
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.'
}

/** "Forgot password" in three steps and no links: the account email, the 6-digit code emailed to
 *  it, then the new password typed twice. The password is only asked for once the code is proven. */
export function ForgotPasswordCard({ requestCode, verifyCode, resetPassword, onDone, backSlot, frame }: ForgotPasswordCardProps) {
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email')
  const [email, setEmail] = useState('')
  const [grant, setGrant] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const emailForm = useForm<z.infer<typeof emailSchema>>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: '' },
  })
  const passwordForm = useForm<z.infer<typeof passwordSchema>>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: '', confirm: '' },
  })

  async function sendCode(values: { email: string }) {
    setBusy(true)
    setError(null)
    try {
      await requestCode(values.email)
      setEmail(values.email)
      setStep('code')
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  async function savePassword(values: { password: string }) {
    setBusy(true)
    setError(null)
    try {
      await resetPassword(email, grant, values.password)
      onDone()
    } catch (e) {
      setError(messageOf(e))
    } finally {
      setBusy(false)
    }
  }

  const title = step === 'email' ? 'Forgot your password?' : step === 'code' ? 'Check your email' : 'Choose a new password'
  const description =
    step === 'email'
      ? "Enter your account email and we'll send you a 6-digit code."
      : step === 'password'
        ? 'Your code is confirmed. Enter your new password twice.'
        : undefined

  const content = (
    <div className="space-y-4">{<>
          {step === 'email' && (
            <Form {...emailForm}>
              <form onSubmit={emailForm.handleSubmit(sendCode)} className="space-y-4">
                <FormField
                  control={emailForm.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email address</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="you@example.com" autoComplete="email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? 'Sending…' : 'Send code'}
                </Button>
              </form>
            </Form>
          )}
          {step === 'code' && (
            <CodeEntry
              email={email}
              submitLabel="Verify code"
              onVerify={async (code) => {
                setGrant(await verifyCode(email, code))
                setStep('password')
              }}
              onResend={() => requestCode(email)}
            />
          )}
          {step === 'password' && (
            <Form {...passwordForm}>
              <form onSubmit={passwordForm.handleSubmit(savePassword)} className="space-y-4">
                <FormField
                  control={passwordForm.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>New password</FormLabel>
                      <FormControl>
                        <PasswordInput placeholder="At least 8 characters" autoComplete="new-password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={passwordForm.control}
                  name="confirm"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Confirm new password</FormLabel>
                      <FormControl>
                        <PasswordInput placeholder="Re-enter your password" autoComplete="new-password" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                {error && <p className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? 'Updating…' : 'Update password'}
                </Button>
              </form>
            </Form>
          )}
          <div className="text-center text-sm">{backSlot}</div>
        </>}</div>
  )

  if (frame) return <>{frame({ title, subtitle: description, children: content })}</>

  return (
    <div className="flex min-h-screen items-center justify-center bg-secondary p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <Logo href="/" size="lg" className="mb-2" />
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent>{content}</CardContent>
      </Card>
    </div>
  )
}
