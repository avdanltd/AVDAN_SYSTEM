import { useState, type ComponentProps, type ComponentType, type ReactNode } from 'react'
import { View } from 'react-native'
import { useMutation } from '@tanstack/react-query'

import { Btn, Field, LinkBtn, Notice } from '../../design/primitives'
import { Txt } from '../../design/text'
import { toast } from '../../lib/toast'
import { isEmail } from '../lib/sign-in'
import { authService } from '../services/auth.service'
import { CodeBoxes, type CodeStepStyle } from './code-boxes'

export interface NewPasswordForm {
  password: string
  setPassword: (value: string) => void
  confirm: string
  setConfirm: (value: string) => void
  show: boolean
  toggleShow: () => void
  error: string | null
  busy: boolean
  submit: () => void
}

interface Props {
  /** The app's sign-in frame. Must be a module-level component, or each step remounts. */
  Frame: ComponentType<{ title: string; onBack?: () => void; plain?: boolean; children: ReactNode }>
  onBack: () => void
  emailField?: Pick<ComponentProps<typeof Field>, 'label' | 'icon' | 'textContentType'>
  codeTitle: string
  codeStep?: CodeStepStyle
  /** Shown under the email and code steps. */
  footer?: ReactNode
  /** Go back to the email step when the reset window ran out. */
  restartOnExpired?: boolean
  renderPassword: (form: NewPasswordForm) => ReactNode
  /** Body of the "password changed" screen. */
  done: ReactNode
}

/**
 * Forgot password, by emailed code only (no link): email, six-digit code, new password typed
 * twice, done. The grant the API returns for a proven code is held in memory and sent with the
 * new password.
 */
export function CodeResetFlow({ Frame, onBack, emailField, codeTitle, codeStep, footer, restartOnExpired, renderPassword, done }: Props) {
  const [step, setStep] = useState<'email' | 'code' | 'password' | 'done'>('email')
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
      if (restartOnExpired && e.message.toLowerCase().includes('expired')) {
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
    if (!isEmail(email)) return setError('Enter a valid email address.')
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
    return <Frame title="" plain>{done}</Frame>
  }

  if (step === 'code') {
    return (
      <Frame title={codeTitle} onBack={() => setStep('email')}>
        <Txt color="muted">If an account matches that email, we have sent it a code.</Txt>
        <CodeBoxes
          {...codeStep}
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
        {footer}
      </Frame>
    )
  }

  if (step === 'password') {
    return renderPassword({
      password, setPassword, confirm, setConfirm, show, toggleShow: () => setShow((v) => !v),
      error, busy: reset.isPending, submit: submitPassword,
    })
  }

  return (
    <Frame title="Forgot your password?" onBack={onBack}>
      <Txt color="muted">Enter your account email and we will send you a six-digit code to choose a new password.</Txt>
      {error ? <Notice tone="danger" icon="info">{error}</Notice> : null}
      <Field
        label="Email address"
        {...emailField}
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={submitEmail}
      />
      <Btn label={error ? 'Try again' : 'Send code'} busy={send.isPending} busyLabel="Sending…" onPress={submitEmail} />
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Back to sign in" onPress={onBack} />
      </View>
      {footer}
    </Frame>
  )
}
