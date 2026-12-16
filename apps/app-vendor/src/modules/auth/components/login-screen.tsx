import { useState } from 'react'
import { Linking, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import {
  ApiClientError, Btn, EmptyBlock, Field, LinkBtn, Notice, SquareBtn, Txt, authService, useDesign, useNetworkStatus, useStartSession,
  type LoginResponse,
} from '@avdan/mobile'

import { describeLoginError } from '../lib/login-errors'
import { REGISTER_URL } from '../lib/links'
import { useAuthNotice } from '../store/auth-notice.store'
import { AuthFooter, AuthFrame } from './auth-frame'
import { CodeBoxes } from './code-boxes'

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

type Problem = { title: string; text: string; inactive: boolean }

/**
 * Vendor sign-in: email + password, or an emailed six-digit code instead. Never a link. Wrong
 * password, an application still under review and a suspended store each get their own message
 * (the API gives distinct codes), and "your session ended" greets a vendor whose session ran out.
 */
export function LoginScreen() {
  const { t } = useDesign()
  const router = useRouter()
  const online = useNetworkStatus()
  const startSession = useStartSession()
  const sessionEnded = useAuthNotice((s) => s.sessionEnded)
  const setSessionEnded = useAuthNotice((s) => s.setSessionEnded)

  const [mode, setMode] = useState<'password' | 'code'>('password')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [locked, setLocked] = useState(false)

  const signedIn = async (data: LoginResponse) => {
    setSessionEnded(false)
    await startSession(data)
  }

  const onFail = (e: Error) => {
    if (e instanceof ApiClientError && e.status === 429) return setLocked(true)
    setProblem(describeLoginError({ code: e instanceof ApiClientError ? e.code : undefined, message: e.message }))
  }

  const login = useMutation({
    mutationFn: () => authService.login({ email: email.trim(), password }),
    onSuccess: signedIn,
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
    if (!EMAIL.test(email.trim())) return setFieldError('Enter a valid email address.')
    if (!password) return setFieldError('Enter your password.')
    clearNotices()
    login.mutate()
  }
  const submitEmail = () => {
    if (!EMAIL.test(email.trim())) return setFieldError('Enter a valid email address.')
    clearNotices()
    sendCode.mutate(email.trim())
  }
  const switchMode = (next: 'password' | 'code') => {
    setMode(next)
    clearNotices()
    setSentTo(null)
  }

  if (locked) {
    return (
      <AuthFrame title="" plain onBack={() => setLocked(false)}>
        <EmptyBlock
          icon="lock"
          tone="danger"
          title="Too many attempts"
          text="Please wait before trying again, or reset your password."
          action="Reset password"
          onAction={() => router.push('/forgot-password')}
        />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Back to sign in" onPress={() => setLocked(false)} />
        </View>
      </AuthFrame>
    )
  }

  if (mode === 'code' && sentTo) {
    return (
      <AuthFrame title="Enter verification code" onBack={() => setSentTo(null)}>
        <CodeBoxes
          email={sentTo}
          purpose="login"
          submitLabel="Verify code"
          onVerified={signedIn}
          onChangeEmail={() => setSentTo(null)}
        />
        <AuthFooter />
      </AuthFrame>
    )
  }

  return (
    <AuthFrame title="Sign in">
      {!online ? (
        <Notice tone="warn" icon="offline">You’re offline. Connect to the internet to sign in.</Notice>
      ) : null}
      {problem ? (
        <Notice tone={problem.inactive ? 'warn' : 'danger'} icon="info">{`${problem.title}. ${problem.text}`}</Notice>
      ) : sessionEnded ? (
        <Notice tone="warn" icon="info">Your session ended. Sign in again to continue securely.</Notice>
      ) : null}
      <Txt color="muted">
        {mode === 'code'
          ? 'Enter your email and we will send you a six-digit code. No password needed.'
          : 'Manage orders, products and earnings.'}
      </Txt>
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
        returnKeyType={mode === 'code' ? 'send' : 'next'}
        onSubmitEditing={mode === 'code' ? submitEmail : undefined}
        error={fieldError && !EMAIL.test(email.trim()) ? fieldError : undefined}
      />
      {mode === 'password' ? (
        <>
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submitPassword}
            error={fieldError && EMAIL.test(email.trim()) ? fieldError : undefined}
            right={<SquareBtn icon="eye" label={show ? 'Hide password' : 'Show password'} size={20} color={show ? t.blue : t.ink} onPress={() => setShow((v) => !v)} />}
          />
          <View style={{ alignItems: 'flex-end', marginTop: -6 }}>
            <LinkBtn label="Forgot password?" onPress={() => router.push('/forgot-password')} />
          </View>
          <Btn label="Sign in" busy={login.isPending} busyLabel="Signing in…" onPress={submitPassword} />
          <Btn label="Use an email code" variant="secondary" onPress={() => switchMode('code')} />
        </>
      ) : (
        <>
          <Btn label="Send code" busy={sendCode.isPending} busyLabel="Sending…" onPress={submitEmail} />
          <Btn label="Sign in with a password" variant="secondary" onPress={() => switchMode('password')} />
        </>
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap' }}>
        <Txt variant="small">New to AVDAN? </Txt>
        <LinkBtn label="Register your store" onPress={() => void Linking.openURL(REGISTER_URL)} />
      </View>
      <AuthFooter />
    </AuthFrame>
  )
}
