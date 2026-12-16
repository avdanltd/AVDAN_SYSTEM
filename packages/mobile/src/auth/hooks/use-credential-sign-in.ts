import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'

import { ApiClientError } from '../../lib/api-client'
import { isEmail } from '../lib/sign-in'
import { authService, type LoginResponse } from '../services/auth.service'

interface Options<P> {
  onSignedIn: (data: LoginResponse) => void | Promise<void>
  /** What this app shows for a failed attempt. A 429 is not passed on: it sets `locked`. */
  toProblem: (e: Error) => P
}

/**
 * The state behind a one-screen sign-in: password, or "email me a code", with a locked screen
 * after too many attempts. Each app draws it its own way. `fieldError` is what the form itself
 * rejected; `problem` is what the server said.
 */
export function useCredentialSignIn<P>({ onSignedIn, toProblem }: Options<P>) {
  const [mode, setMode] = useState<'password' | 'code'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [problem, setProblem] = useState<P | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)

  const onFail = (e: Error) => {
    if (e instanceof ApiClientError && e.status === 429) return setLocked(true)
    setProblem(() => toProblem(e))
  }

  const login = useMutation({
    mutationFn: () => authService.login({ email: email.trim(), password }),
    onSuccess: onSignedIn,
    onError: onFail,
  })
  const sendCode = useMutation({
    mutationFn: (value: string) => authService.requestOtp(value, 'login'),
    onSuccess: (_d, value) => setSentTo(value),
    onError: onFail,
  })

  const clearNotices = () => {
    setFieldError(null)
    setProblem(null)
  }
  const submitPassword = () => {
    if (!isEmail(email)) return setFieldError('Enter a valid email address.')
    if (!password) return setFieldError('Enter your password.')
    clearNotices()
    login.mutate()
  }
  const submitEmail = () => {
    if (!isEmail(email)) return setFieldError('Enter a valid email address.')
    clearNotices()
    sendCode.mutate(email.trim())
  }
  const switchMode = (next: 'password' | 'code') => {
    setMode(next)
    clearNotices()
    setSentTo(null)
  }

  return {
    mode, email, setEmail, password, setPassword, show, toggleShow: () => setShow((v) => !v),
    fieldError, problem, sentTo, clearSentTo: () => setSentTo(null), locked, unlock: () => setLocked(false),
    login, sendCode, submitPassword, submitEmail, switchMode,
  }
}
