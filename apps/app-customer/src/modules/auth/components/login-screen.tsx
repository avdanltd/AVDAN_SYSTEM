import { Linking, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Btn, CodeBoxes, Field, LinkBtn, Notice, PasswordField, Txt, useCredentialSignIn } from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

import { useFinishSignIn } from '../hooks/use-finish-sign-in'
import { AuthFrame, AuthResult, LegalText } from './auth-frame'

/**
 * Sign in. Two ways in, both through the emailed-code or password endpoints the API already has:
 * email + password, or "email me a code" (six digits, no link, no token on screen).
 */
export function LoginScreen({ onBack }: { onBack: () => void }) {
  const router = useRouter()
  const finish = useFinishSignIn()
  const {
    mode, email, setEmail, password, setPassword, show, toggleShow, fieldError, problem, sentTo, clearSentTo,
    locked, unlock, login, sendCode, submitPassword, submitEmail, switchMode,
  } = useCredentialSignIn({ onSignedIn: finish, toProblem: (e) => e.message })
  const error = fieldError ?? problem

  if (locked) {
    return (
      <AuthFrame title="" plain onBack={unlock}>
        <AuthResult
          icon="lock"
          tone="danger"
          title="Too many attempts"
          text="Please wait before trying again, or reset your password."
          action="Reset password"
          onAction={() => router.push('/forgot-password')}
        >
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Back to sign in" onPress={unlock} />
          </View>
        </AuthResult>
      </AuthFrame>
    )
  }

  if (mode === 'code' && sentTo) {
    return (
      <AuthFrame title="Check your email" onBack={clearSentTo}>
        <CodeBoxes
          email={sentTo}
          purpose="login"
          submitLabel="Sign in"
          onVerified={finish}
          onChangeEmail={clearSentTo}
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
          <PasswordField
            label="Password"
            icon="lock"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            show={show}
            onToggle={toggleShow}
            eyeColor="muted"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            returnKeyType="go"
            onSubmitEditing={submitPassword}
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
