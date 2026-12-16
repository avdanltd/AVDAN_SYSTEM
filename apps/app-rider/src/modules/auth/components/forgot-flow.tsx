import { useState } from 'react'
import { View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { ApiClientError, Btn, CodeInput, Field, LinkBtn, Notice, SquareBtn, Txt, authService, toast, useDesign } from '@avdan/mobile'

import { describeLoginError } from '../lib/login-errors'
import { AuthFrame } from './auth-frame'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CODE_LENGTH = 6

const messageFor = (e: Error): string =>
  e instanceof ApiClientError && e.status === 429
    ? describeLoginError({ status: 429, message: e.message }).text
    : e.message || 'Something went wrong. Check your connection and try again.'

/**
 * Forgot password by emailed code only. The grant the API returns for a proven code is held in
 * memory and sent with the new password, so a refused password never costs the rider the code.
 */
export function ForgotFlow({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { t } = useDesign()
  const [step, setStep] = useState<'email' | 'reset'>('email')
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [grant, setGrant] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const changeCode = (value: string) => {
    setCode(value)
    setGrant('')
    // Typing a new code retires the message about the old one. An emptied box keeps it: that
    // is the screen clearing an expired code, and the rider still needs to read why.
    if (value) setError(null)
  }

  const send = useMutation({
    mutationFn: () => authService.requestOtp(email.trim(), 'reset_password'),
    networkMode: 'always',
    onSuccess: () => {
      setError(null)
      changeCode('')
      if (step === 'reset') toast.success('A new code has been sent')
      setStep('reset')
    },
    onError: (e: Error) => setError(messageFor(e)),
  })

  const reset = useMutation({
    mutationFn: async () => {
      let proof = grant
      if (!proof) {
        const result = await authService.verifyOtp({ email: email.trim(), purpose: 'reset_password', code })
        proof = result.grant ?? ''
        setGrant(proof)
      }
      await authService.resetPassword({ email: email.trim(), grant: proof, password })
    },
    networkMode: 'always',
    onSuccess: () => {
      toast.success('Password updated', 'Sign in with your new password.')
      onDone()
    },
    onError: (e: Error) => {
      if (e.message.toLowerCase().includes('expired')) changeCode('')
      setError(messageFor(e))
    },
  })

  const submitEmail = () => {
    if (!EMAIL.test(email.trim())) return setError('Enter a valid email address.')
    setError(null)
    send.mutate()
  }
  const submitReset = () => {
    // Only a server rejection marks the code boxes; a mismatched password is not the code's fault.
    reset.reset()
    if (!grant && code.length !== CODE_LENGTH) return setError('Enter the six-digit code from your email.')
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('Passwords do not match.')
    setError(null)
    reset.mutate()
  }

  const notice = error ? <Notice tone="danger" icon="alert">{error}</Notice> : null
  const eye = (
    <SquareBtn icon="eye" label={show ? 'Hide password' : 'Show password'} size={20} color={show ? t.blue : t.ink} onPress={() => setShow((v) => !v)} />
  )

  if (step === 'reset') {
    return (
      <AuthFrame
        barTitle="Reset password"
        onBack={() => { setError(null); setStep('email') }}
        title="Create a new password"
        subtitle="Use the code sent to your email to reset your password."
      >
        {notice}
        <View style={{ gap: 7 }}>
          <Txt bold style={{ fontSize: 14 }}>Reset code</Txt>
          <CodeInput value={code} onChange={changeCode} invalid={reset.isError && !!error && !grant && code.length === CODE_LENGTH} autoFocus />
        </View>
        <Field label="New password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" right={eye} />
        <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} placeholder="Repeat your password" secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={submitReset} right={eye} />
        <Btn label="Reset password" busy={reset.isPending} busyLabel="Updating…" onPress={submitReset} />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label={send.isPending ? 'Sending…' : 'Resend code'} onPress={() => { if (!send.isPending) send.mutate() }} />
        </View>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame
      barTitle="Forgot password"
      onBack={onBack}
      title="Reset your password"
      subtitle="Enter your rider email to receive a six-digit reset code."
    >
      {notice}
      <Field
        label="Email address"
        value={email}
        onChangeText={setEmail}
        placeholder="rider@example.com"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={submitEmail}
      />
      <Btn label="Send reset code" busy={send.isPending} busyLabel="Sending…" onPress={submitEmail} />
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Back to sign in" onPress={onBack} />
      </View>
    </AuthFrame>
  )
}
