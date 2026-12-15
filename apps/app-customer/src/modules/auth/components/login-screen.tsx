import { useState } from 'react'
import { Linking, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { Btn, Field, LinkBtn, Notice, SquareBtn, Txt, ApiClientError, authService, useDesign } from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

import { useFinishSignIn } from '../hooks/use-finish-sign-in'
import { AuthFrame, AuthResult, LegalText } from './auth-frame'
import { CodeBoxes } from './code-boxes'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Sign in. Two ways in, both through the emailed-code or password endpoints the API already has:
 * email + password, or "email me a code" (six digits, no link, no token on screen).
 */
export function LoginScreen({ onBack }: { onBack: () => void }) {
  const { t } = useDesign()
  const router = useRouter()
  const finish = useFinishSignIn()
  const [mode, setMode] = useState<'password' | 'code'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)

  const onFail = (e: Error) => {
    if (e instanceof ApiClientError && e.status === 429) setLocked(true)
    else setError(e.message)
  }

  const login = useMutation({
    mutationFn: () => authService.login({ email: email.trim(), password }),
    onSuccess: finish,
    onError: onFail,
  })
  const sendCode = useMutation({
    mutationFn: (value: string) => authService.requestOtp(value, 'login'),
    onSuccess: (_d, value) => setSentTo(value),
    onError: onFail,
  })

  const submitPassword = () => {
    if (!EMAIL.test(email.trim())) return setError('Enter a valid email address.')
    if (!password) return setError('Enter your password.')
    setError(null)
    login.mutate()
  }
  const submitEmail = () => {
    if (!EMAIL.test(email.trim())) return setError('Enter a valid email address.')
    setError(null)
    sendCode.mutate(email.trim())
  }
  const switchMode = (next: 'password' | 'code') => {
    setMode(next)
    setError(null)
    setSentTo(null)
  }

  if (locked) {
    return (
      <AuthFrame title="" plain onBack={() => setLocked(false)}>
        <AuthResult
          icon="lock"
          tone="danger"
          title="Too many attempts"
          text="Please wait before trying again, or reset your password."
          action="Reset password"
          onAction={() => router.push('/forgot-password')}
        >
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Back to sign in" onPress={() => setLocked(false)} />
          </View>
        </AuthResult>
      </AuthFrame>
    )
  }

  if (mode === 'code' && sentTo) {
    return (
      <AuthFrame title="Check your email" onBack={() => setSentTo(null)}>
        <CodeBoxes
          email={sentTo}
          purpose="login"
          submitLabel="Sign in"
          onVerified={finish}
          onChangeEmail={() => setSentTo(null)}
        />
      </AuthFrame>
    )
  }

  const emailField = (
    <Field
      label="Email"
      icon="mail"
      value={email}
      onChangeText={setEmail}
      placeholder="you@example.com"
      autoCapitalize="none"
      autoCorrect={false}
      autoComplete="email"
      keyboardType="email-address"
      returnKeyType={mode === 'code' ? 'send' : 'next'}
      onSubmitEditing={mode === 'code' ? submitEmail : undefined}
    />
  )

  return (
    <AuthFrame title="Welcome back" onBack={onBack}>
      <Txt color="muted">
        {mode === 'code'
          ? 'Enter your email and we will send you a six-digit code. No password needed.'
          : 'Sign in to continue shopping and track orders.'}
      </Txt>
      {error ? <Notice tone="danger" icon="info">{error}</Notice> : null}
      {emailField}
      {mode === 'password' ? (
        <>
          <Field
            label="Password"
            icon="lock"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            returnKeyType="go"
            onSubmitEditing={submitPassword}
            right={<SquareBtn icon="eye" label={show ? 'Hide password' : 'Show password'} size={20} color={show ? t.blue : t.muted} onPress={() => setShow((v) => !v)} />}
          />
          <View style={{ alignItems: 'flex-end', marginTop: -6 }}>
            <LinkBtn label="Forgot password?" onPress={() => router.push('/forgot-password')} />
          </View>
          <Btn label="Sign in" busy={login.isPending} busyLabel="Signing in…" onPress={submitPassword} />
        </>
      ) : (
        <Btn label="Send code" busy={sendCode.isPending} busyLabel="Sending…" onPress={submitEmail} />
      )}
      <View style={{ alignItems: 'center' }}>
        <LinkBtn
          label={mode === 'password' ? 'Email me a code instead' : 'Sign in with a password instead'}
          onPress={() => switchMode(mode === 'password' ? 'code' : 'password')}
        />
        <LinkBtn label="New to AVDAN? Create account" onPress={() => router.replace('/register')} />
      </View>
      <LegalText />
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Trouble signing in? Get help" onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAILS.customer}`)} />
      </View>
    </AuthFrame>
  )
}
