'use client'

import { useEffect, useState } from 'react'

import { Button } from '../ui/button'
import { Input } from '../ui/input'

const RESEND_SECONDS = 60

function hideEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return email
  return `${local[0]}***@${domain}`
}

function messageOf(e: unknown): string {
  return e instanceof Error ? e.message : 'Something went wrong. Please try again.'
}

export interface CodeEntryProps {
  email: string
  /** Check the code; throw (with a readable message) when it is wrong or expired. */
  onVerify: (code: string) => Promise<void>
  /** Ask for a fresh code. The API's own rate limits apply. */
  onResend: () => Promise<void>
  submitLabel?: string
}

/** Where a person types the 6-digit code emailed to them. Used for sign-up, sign-in and password
 *  reset alike. A wrong code shows the API's message and leaves "Resend code" available once the
 *  timer runs out. */
export function CodeEntry({ email, onVerify, onResend, submitLabel = 'Verify' }: CodeEntryProps) {
  const [code, setCode] = useState('')
  const [seconds, setSeconds] = useState(RESEND_SECONDS)
  const [busy, setBusy] = useState<'verify' | 'resend' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [note, setNote] = useState<string | null>(null)

  useEffect(() => {
    if (seconds <= 0) return
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [seconds])

  async function verify(e: React.FormEvent) {
    e.preventDefault()
    setBusy('verify')
    setError(null)
    setNote(null)
    try {
      await onVerify(code)
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(null)
    }
  }

  async function resend() {
    setBusy('resend')
    setError(null)
    try {
      await onResend()
      setCode('')
      setSeconds(RESEND_SECONDS)
      setNote('A new code has been sent.')
    } catch (err) {
      setError(messageOf(err))
    } finally {
      setBusy(null)
    }
  }

  return (
    <form onSubmit={verify} className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Enter the 6-digit code we sent to <span className="font-medium text-foreground">{hideEmail(email)}</span>.
        It stays valid for 10 minutes.
      </p>
      <Input
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        autoFocus
        maxLength={6}
        placeholder="••••••"
        aria-label="6-digit code"
        aria-invalid={error ? true : undefined}
        className="h-14 text-center text-2xl font-semibold tracking-[0.5em]"
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      {note && !error && <p className="text-sm text-muted-foreground">{note}</p>}
      <Button type="submit" className="w-full" disabled={code.length !== 6 || busy !== null}>
        {busy === 'verify' ? 'Verifying…' : submitLabel}
      </Button>
      <button
        type="button"
        onClick={resend}
        disabled={seconds > 0 || busy !== null}
        className="block w-full text-center text-sm text-primary hover:underline disabled:cursor-not-allowed disabled:text-muted-foreground disabled:no-underline"
      >
        {seconds > 0 ? `Resend code in ${seconds}s` : busy === 'resend' ? 'Sending…' : 'Resend code'}
      </button>
    </form>
  )
}
