import { Linking, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  Btn, CodeBoxes, EmptyBlock, Field, LinkBtn, Notice, PasswordField, Txt, isEmail, loginErrorInfo, useCredentialSignIn, useNetworkStatus,
  useStartSession, type LoginResponse,
} from '@avdan/mobile'

import { VENDOR_CODE_STEP } from '../lib/code-step'
import { describeLoginError } from '../lib/login-errors'
import { REGISTER_URL } from '../lib/links'
import { useAuthNotice } from '../store/auth-notice.store'
import { AuthFooter, AuthFrame } from './auth-frame'

/**
 * Vendor sign-in: email + password, or an emailed six-digit code instead. Never a link. Wrong
 * password, an application still under review and a suspended store each get their own message
 * (the API gives distinct codes), and "your session ended" greets a vendor whose session ran out.
 */
export function LoginScreen() {
  const router = useRouter()
  const online = useNetworkStatus()
  const startSession = useStartSession()
  const sessionEnded = useAuthNotice((s) => s.sessionEnded)
  const setSessionEnded = useAuthNotice((s) => s.setSessionEnded)

  const signedIn = async (data: LoginResponse) => {
    setSessionEnded(false)
    await startSession(data)
  }
  const {
    mode, email, setEmail, password, setPassword, show, toggleShow, fieldError, problem, sentTo, clearSentTo,
    locked, unlock, login, sendCode, submitPassword, submitEmail, switchMode,
  } = useCredentialSignIn({ onSignedIn: signedIn, toProblem: (e) => describeLoginError(loginErrorInfo(e)) })

  if (locked) {
    return (
      <AuthFrame title="" plain onBack={unlock}>
        <EmptyBlock
          icon="lock"
          tone="danger"
          title="Too many attempts"
          text="Please wait before trying again, or reset your password."
          action="Reset password"
          onAction={() => router.push('/forgot-password')}
        />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Back to sign in" onPress={unlock} />
        </View>
      </AuthFrame>
    )
  }

  if (mode === 'code' && sentTo) {
    return (
      <AuthFrame title="Enter verification code" onBack={clearSentTo}>
        <CodeBoxes
          {...VENDOR_CODE_STEP}
          email={sentTo}
          purpose="login"
          submitLabel="Verify code"
          onVerified={signedIn}
          onChangeEmail={clearSentTo}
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
        error={fieldError && !isEmail(email) ? fieldError : undefined}
      />
      {mode === 'password' ? (
        <>
          <PasswordField
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            show={show}
            onToggle={toggleShow}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submitPassword}
            error={fieldError && isEmail(email) ? fieldError : undefined}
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
