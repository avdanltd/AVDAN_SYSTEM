import { useState } from 'react'
import { Linking, Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { Btn, Field, Icon, LinkBtn, Notice, SquareBtn, Txt, authService, registerSchema, toast, useDesign } from '@avdan/mobile'

import { useFinishSignIn } from '../hooks/use-finish-sign-in'
import { AuthFrame, AuthResult } from './auth-frame'
import { CodeBoxes } from './code-boxes'

type FieldName = 'name' | 'email' | 'phone' | 'password' | 'confirmPassword'
type Step = 'details' | 'code' | 'verified'

const SITE = 'https://avdanstore.com'

/** Create account, then the six-digit code the API emails, then "account verified". */
export function RegisterFlow({ onBack }: { onBack: () => void }) {
  const { t } = useDesign()
  const router = useRouter()
  const finish = useFinishSignIn()
  const [step, setStep] = useState<Step>('details')
  const [values, setValues] = useState<Record<FieldName, string>>({ name: '', email: '', phone: '', password: '', confirmPassword: '' })
  const [show, setShow] = useState(false)
  const [agreed, setAgreed] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const set = (name: FieldName) => (text: string) => setValues((v) => ({ ...v, [name]: text }))

  const create = useMutation({
    mutationFn: authService.registerCustomer,
    onSuccess: () => {
      toast.success('Check your email for the verification code')
      setStep('code')
    },
    onError: (e: Error) => setError(e.message),
  })

  // The API's verify step does not sign anyone in, so "Start shopping" signs in with the details
  // just typed (kept only in this component's state). If that fails, fall back to the sign-in screen.
  const startShopping = useMutation({
    mutationFn: () => authService.login({ email: values.email.trim(), password: values.password }),
    onSuccess: finish,
    onError: () => router.replace('/login'),
  })

  const submit = () => {
    const parsed = registerSchema.safeParse(values)
    if (!parsed.success) return setError(parsed.error.issues[0]?.message ?? 'Check your details')
    if (!agreed) return setError('Agree to the Terms and Privacy Policy to create an account.')
    setError(null)
    const { name, email, phone, password } = parsed.data
    create.mutate({ name, email, phone, password })
  }

  if (step === 'verified') {
    return (
      <AuthFrame title="" plain>
        <AuthResult
          icon="check"
          title="Account verified"
          text="Your account is ready. You can now save items, follow stores and check out."
          action={startShopping.isPending ? 'Signing you in…' : 'Start shopping'}
          onAction={() => (startShopping.isPending ? undefined : startShopping.mutate())}
        />
      </AuthFrame>
    )
  }

  if (step === 'code') {
    return (
      <AuthFrame title="Verify your email" onBack={() => setStep('details')}>
        <CodeBoxes
          email={values.email.trim()}
          purpose="verify_email"
          submitLabel="Verify email"
          onVerified={() => setStep('verified')}
          onChangeEmail={() => setStep('details')}
        />
      </AuthFrame>
    )
  }

  const link = (path: string) => () => void Linking.openURL(`${SITE}${path}`)

  return (
    <AuthFrame
      title="Create your account"
      onBack={onBack}
      footer={<Btn label="Create account" busy={create.isPending} busyLabel="Creating account…" onPress={submit} />}
    >
      {error ? <Notice tone="danger" icon="info">{error}</Notice> : null}
      <Field label="Full name" icon="user" value={values.name} onChangeText={set('name')} placeholder="First and last name" autoComplete="name" autoCapitalize="words" returnKeyType="next" />
      <Field label="Email" icon="mail" value={values.email} onChangeText={set('email')} placeholder="you@example.com" autoCapitalize="none" autoCorrect={false} autoComplete="email" keyboardType="email-address" returnKeyType="next" />
      <Field label="Phone number" icon="phone" value={values.phone} onChangeText={set('phone')} placeholder="+234 800 000 0000" autoComplete="tel" keyboardType="phone-pad" returnKeyType="next" />
      <Field
        label="Password"
        icon="lock"
        value={values.password}
        onChangeText={set('password')}
        placeholder="Create password"
        secureTextEntry={!show}
        autoCapitalize="none"
        autoComplete="new-password"
        returnKeyType="next"
        right={<SquareBtn icon="eye" label={show ? 'Hide password' : 'Show password'} size={20} color={show ? t.blue : t.muted} onPress={() => setShow((v) => !v)} />}
      />
      <Txt variant="caption" color="muted" style={{ marginTop: -6 }}>Use 8 or more characters.</Txt>
      <Field label="Confirm password" icon="lock" value={values.confirmPassword} onChangeText={set('confirmPassword')} placeholder="Repeat password" secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" returnKeyType="go" onSubmitEditing={submit} />
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        accessibilityLabel="I agree to the Terms and Privacy Policy"
        onPress={() => setAgreed((v) => !v)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 48 }}
      >
        <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 1, borderColor: agreed ? t.primary : t.line, backgroundColor: agreed ? t.primary : t.bg, alignItems: 'center', justifyContent: 'center' }}>
          {agreed ? <Icon name="check" size={16} color="#ffffff" /> : null}
        </View>
        <Txt variant="small" style={{ flex: 1 }}>
          I agree to the{' '}
          <Txt variant="small" color="blue" bold accessibilityRole="link" onPress={link('/terms')}>Terms</Txt>
          {' '}and{' '}
          <Txt variant="small" color="blue" bold accessibilityRole="link" onPress={link('/privacy')}>Privacy Policy</Txt>.
        </Txt>
      </Pressable>
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Already registered? Sign in" onPress={() => router.replace('/login')} />
      </View>
    </AuthFrame>
  )
}
