'use client'

import { useState } from 'react'

import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Label } from '../primitives/label'
import { CodeEntry } from './code-entry'

export interface CodeSignInProps {
  requestCode: (email: string) => Promise<void>
  /** Check the code. When it is right the API has already signed the person in; this should
   *  finish the job the password form would (load the profile, go to the right page). */
  verifyCode: (email: string, code: string) => Promise<void>
  onUsePassword: () => void
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Sign in with a code from email instead of a password: email, then the code. */
export function CodeSignIn({ requestCode, verifyCode, onUsePassword }: CodeSignInProps) {
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function send(e: React.FormEvent) {
    e.preventDefault()
    const value = email.trim()
    if (!EMAIL_PATTERN.test(value)) return setError('Enter a valid email address.')
    setBusy(true)
    setError(null)
    try {
      await requestCode(value)
      setSentTo(value)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-6 space-y-4">
      {sentTo ? (
        <>
          <CodeEntry
            email={sentTo}
            submitLabel="Sign in"
            onVerify={(code) => verifyCode(sentTo, code)}
            onResend={() => requestCode(sentTo)}
          />
          <button type="button" onClick={() => setSentTo(null)} className="block w-full text-center text-sm text-muted-foreground hover:underline">
            Use a different email
          </button>
        </>
      ) : (
        <form onSubmit={send} className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Enter your email and we&apos;ll send you a 6-digit code to sign in. No password needed.
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="code-signin-email">Email address</Label>
            <Input
              id="code-signin-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <Button type="submit" className="w-full" size="lg" disabled={busy}>
            {busy ? 'Sending…' : 'Send code'}
          </Button>
        </form>
      )}
      <button type="button" onClick={onUsePassword} className="block w-full text-center text-sm font-medium text-primary hover:underline">
        Sign in with a password instead
      </button>
    </div>
  )
}
