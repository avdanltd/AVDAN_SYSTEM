import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import {
  ApiClientError, Btn, CodeInput, Divider, Field, LinkBtn, Notice, SquareBtn, Txt, authService, loginSchema, toast,
  useDesign, useNetworkStatus, useSessionNotice, useStartSession, type LoginResponse,
} from '@avdan/mobile'

import { describeLoginError, type LoginProblem } from '../lib/login-errors'
import { AuthFrame } from './auth-frame'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const CODE_LENGTH = 6
const RESEND_SECONDS = 60

type Step = 'password' | 'email' | 'code'

const toProblem = (e: Error): LoginProblem =>
  describeLoginError(
    e instanceof ApiClientError ? { code: e.code, status: e.status, message: e.message } : { message: e.message },
  )

/** Rider sign-in: email and password, or an emailed six-digit code. Codes only, never a link. */
export function LoginScreen() {
  const { t } = useDesign()
  const router = useRouter()
  const online = useNetworkStatus()
  const startSession = useStartSession()
  const sessionEnded = useSessionNotice((s) => s.sessionEnded)
  const setSessionEnded = useSessionNotice((s) => s.setSessionEnded)

  const [step, setStep] = useState<Step>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [code, setCode] = useState('')
  const [seconds, setSeconds] = useState(0)
  const [emailError, setEmailError] = useState<string>()
  const [passwordError, setPasswordError] = useState<string>()
  const [problem, setProblem] = useState<LoginProblem | null>(null)

  useEffect(() => {
    if (seconds <= 0) return
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [seconds])

  const signedIn = async (data: LoginResponse) => {
    setSessionEnded(false)
    await startSession(data)
  }
  const onFail = (e: Error) => setProblem(toProblem(e))

  const login = useMutation({
    mutationFn: () => authService.login({ email: email.trim(), password }),
    networkMode: 'always',
    onSuccess: signedIn,
    onError: onFail,
  })
  const send = useMutation({
    mutationFn: () => authService.requestOtp(email.trim(), 'login'),
    networkMode: 'always',
    onSuccess: () => {
      if (step === 'code') toast.success('A new code has been sent')
      setCode('')
      // A resent code starts clean: the old code's error no longer applies.
      setProblem(null)
      setSeconds(RESEND_SECONDS)
      setStep('code')
    },
    onError: onFail,
  })
  const verify = useMutation({
    mutationFn: () => authService.verifyOtp({ email: email.trim(), purpose: 'login', code }),
    networkMode: 'always',
    onSuccess: signedIn,
    onError: onFail,
  })

  const clearNotices = () => {
    setEmailError(undefined)
    setPasswordError(undefined)
    setProblem(null)
  }
  const goTo = (next: Step) => {
    clearNotices()
    setCode('')
    setStep(next)
  }

  const submitPassword = () => {
    clearNotices()
    const result = loginSchema.safeParse({ email: email.trim(), password })
    if (!EMAIL.test(email.trim())) return setEmailError('Enter a valid email address.')
    if (!result.success) return setPasswordError(result.error.issues[0]?.message ?? 'Enter your password.')
    login.mutate()
  }
  const submitEmail = () => {
    clearNotices()
    if (!EMAIL.test(email.trim())) return setEmailError('Enter a valid email address.')
    send.mutate()
  }
  const submitCode = () => {
    if (code.length !== CODE_LENGTH || verify.isPending) return
    setProblem(null)
    verify.mutate()
  }

  const notice = problem ? (
    <Notice tone={problem.inactive ? 'warn' : 'danger'} icon="alert">{`${problem.title}. ${problem.text}`}</Notice>
  ) : null

  const emailField = (onSubmit?: () => void) => (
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
      returnKeyType={onSubmit ? 'send' : 'next'}
      onSubmitEditing={onSubmit}
      error={emailError}
    />
  )

  if (step === 'code') {
    return (
      <AuthFrame
        barTitle="Verify email"
        onBack={() => goTo('email')}
        title="Check your email"
        subtitle={`Enter the six-digit code sent to ${email.trim()}.`}
      >
        {notice}
        <View style={{ gap: 7 }}>
          <Txt bold style={{ fontSize: 14 }}>Email code</Txt>
          <CodeInput value={code} onChange={(v) => { setCode(v); setProblem(null) }} invalid={!!problem} autoFocus onSubmit={submitCode} />
        </View>
        <Btn label="Verify and sign in" busy={verify.isPending} busyLabel="Verifying…" disabled={code.length !== CODE_LENGTH} onPress={submitCode} />
        <View style={{ alignItems: 'center' }}>
          {seconds > 0 ? (
            <Txt bold color="muted" style={{ fontSize: 13 }}>Resend in 00:{String(seconds).padStart(2, '0')}</Txt>
          ) : (
            <LinkBtn label={send.isPending ? 'Sending…' : 'Resend code'} onPress={() => { if (!send.isPending) send.mutate() }} />
          )}
        </View>
        <Btn label="Use a different email" variant="secondary" onPress={() => goTo('email')} />
      </AuthFrame>
    )
  }

  if (step === 'email') {
    return (
      <AuthFrame
        barTitle="Email code"
        onBack={() => goTo('password')}
        title="Sign in with a code"
        subtitle="We will send a six-digit code to your email."
      >
        {notice}
        {emailField(submitEmail)}
        <Btn label="Send code" busy={send.isPending} busyLabel="Sending…" onPress={submitEmail} />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Back to sign in" onPress={() => goTo('password')} />
        </View>
      </AuthFrame>
    )
  }

  return (
    <AuthFrame title="Welcome back" subtitle="Sign in to start accepting deliveries.">
      {!online ? <Notice tone="warn" icon="offline">You’re offline. Connect to the internet to sign in.</Notice> : null}
      {notice ?? (sessionEnded ? (
        <Notice tone="warn" icon="info">Your session expired. Sign in again to continue.</Notice>
      ) : null)}
      {emailField()}
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        placeholder="Enter your password"
        secureTextEntry={!show}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submitPassword}
        error={passwordError}
        right={<SquareBtn icon="eye" label={show ? 'Hide password' : 'Show password'} size={20} color={show ? t.blue : t.ink} onPress={() => setShow((v) => !v)} />}
      />
      <View style={{ alignItems: 'flex-end' }}>
        <LinkBtn label="Forgot password?" onPress={() => router.push('/forgot-password')} />
      </View>
      <Btn label="Sign in" busy={login.isPending} busyLabel="Signing in…" onPress={submitPassword} />
      <View style={styles.or}>
        <View style={{ flex: 1 }}><Divider /></View>
        <Txt variant="caption" color="muted">or</Txt>
        <View style={{ flex: 1 }}><Divider /></View>
      </View>
      <Btn label="Sign in with email code" icon="mail" variant="secondary" onPress={() => goTo('email')} />
    </AuthFrame>
  )
}

const styles = StyleSheet.create({
  or: { flexDirection: 'row', alignItems: 'center', gap: 10 },
})
