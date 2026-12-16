import { useState } from 'react'
import { View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { Btn, EmptyBlock, Field, LinkBtn, Notice, SquareBtn, Txt, authService, toast, useDesign } from '@avdan/mobile'

import { AuthFooter, AuthFrame } from './auth-frame'
import { CodeBoxes } from './code-boxes'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
type Step = 'email' | 'code' | 'password' | 'done'

/**
 * Forgot password, by emailed code only (no link): email, six-digit code, new password typed
 * twice, done. The grant the API returns for a proven code is held in memory and sent with the
 * new password (same three calls as the shared reset flow). If the reset window ran out, the
 * vendor is sent back to the first step with a plain message.
 */
export function ForgotFlow({ onBack, onSignIn }: { onBack: () => void; onSignIn: () => void }) {
  const { t } = useDesign()
  const [step, setStep] = useState<Step>('email')
  const [email, setEmail] = useState('')
  const [grant, setGrant] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = useMutation({
    mutationFn: (value: string) => authService.requestOtp(value, 'reset_password'),
    onSuccess: () => {
      setError(null)
      setStep('code')
    },
    onError: (e: Error) => setError(e.message || 'We could not send the code. Check your connection and try again.'),
  })

  const reset = useMutation({
    mutationFn: () => authService.resetPassword({ email: email.trim(), grant, password }),
    onSuccess: () => {
      toast.success('Password updated')
      setStep('done')
    },
    onError: (e: Error) => {
      if (e.message.toLowerCase().includes('expired')) {
        // The reset window closed: start again from the email.
        setPassword('')
        setConfirm('')
        setGrant('')
        setError('That reset expired. Enter your email to get a new code.')
        setStep('email')
        return
      }
      setError(e.message)
    },
  })

  const submitEmail = () => {
    if (!EMAIL.test(email.trim())) return setError('Enter a valid email address.')
    setError(null)
    send.mutate(email.trim())
  }
  const submitPassword = () => {
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('Passwords do not match.')
    setError(null)
    reset.mutate()
  }

  if (step === 'done') {
    return (
      <AuthFrame title="" plain>
        <EmptyBlock icon="check" title="Password changed" text="Use your new password the next time you sign in." action="Sign in" onAction={onSignIn} />
      </AuthFrame>
    )
  }

  if (step === 'code') {
    return (
      <AuthFrame title="Enter verification code" onBack={() => setStep('email')}>
        <Txt color="muted">If an account matches that email, we have sent it a code.</Txt>
        <CodeBoxes
          email={email.trim()}
          purpose="reset_password"
          submitLabel="Verify code"
          onVerified={(result) => {
            if (!result.grant) return
            setGrant(result.grant)
            setError(null)
            setStep('password')
          }}
          onChangeEmail={() => setStep('email')}
        />
        <AuthFooter />
      </AuthFrame>
    )
  }

  if (step === 'password') {
    const eye = (
      <SquareBtn icon="eye" label={show ? 'Hide password' : 'Show password'} size={20} color={show ? t.blue : t.ink} onPress={() => setShow((v) => !v)} />
    )
    return (
      <AuthFrame title="Create new password" onBack={onBack}>
        <Txt color="muted">Your code is confirmed. Enter your new password twice.</Txt>
        {error ? <Notice tone="danger" icon="info">{error}</Notice> : null}
        <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" right={eye} />
        <Txt variant="caption" color="muted" style={{ marginTop: -6 }}>Use 8 or more characters.</Txt>
        <Field label="Confirm new password" value={confirm} onChangeText={setConfirm} secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={submitPassword} right={eye} />
        <Btn label="Set new password" busy={reset.isPending} busyLabel="Updating…" onPress={submitPassword} />
        <AuthFooter />
      </AuthFrame>
    )
  }

  return (
    <AuthFrame title="Forgot your password?" onBack={onBack}>
      <Txt color="muted">Enter your account email and we will send you a six-digit code to choose a new password.</Txt>
      {error ? <Notice tone="danger" icon="info">{error}</Notice> : null}
      <Field
        label="Email address"
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={submitEmail}
      />
      <Btn label={error ? 'Try again' : 'Send code'} busy={send.isPending} busyLabel="Sending…" onPress={submitEmail} />
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Back to sign in" onPress={onBack} />
      </View>
      <AuthFooter />
    </AuthFrame>
  )
}
