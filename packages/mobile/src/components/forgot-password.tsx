import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'
import { authService } from '../auth/services/auth.service'
import { toast } from '../lib/toast'
import { Button } from './ui'
import { OtpCodeStep } from './otp-code-step'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** "Forgot password" screen shared by every app, in three steps and no links:
 *  1. the account email, 2. the 6-digit code emailed to it, 3. the new password (typed twice).
 *  The password is only asked for once the code is proven, and is sent with the email and the
 *  grant the API gave for that code. */
export function ForgotPasswordScreen() {
  const { colors } = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email')
  const [email, setEmail] = useState('')
  const [grant, setGrant] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)

  const send = useMutation({
    mutationFn: (value: string) => authService.requestOtp(value, 'reset_password'),
    onSuccess: () => {
      setStep('code')
      setError(null)
    },
    onError: (e: Error) => setError(e.message),
  })

  const reset = useMutation({
    mutationFn: () => authService.resetPassword({ email: email.trim(), grant, password }),
    onSuccess: () => {
      toast.success('Password updated. Please sign in.')
      router.back()
    },
    onError: (e: Error) => setError(e.message),
  })

  const submitEmail = () => {
    if (!EMAIL_PATTERN.test(email.trim())) return setError('Enter a valid email address.')
    setError(null)
    send.mutate(email.trim())
  }

  const submitPassword = () => {
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('Passwords do not match.')
    setError(null)
    reset.mutate()
  }

  const box = (props: React.ComponentProps<typeof TextInput>) => (
    <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <TextInput
        style={[styles.input, { color: colors.foreground }]}
        placeholderTextColor={colors.subtleForeground}
        {...props}
      />
    </View>
  )

  return (
    <KeyboardAvoidingView
      style={[styles.flex, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingTop: insets.top + spacing.xxl, paddingBottom: insets.bottom + spacing.xxl }]}
        keyboardShouldPersistTaps="handled"
      >
        {step === 'email' ? (
          <>
            <Text style={[styles.title, { color: colors.foreground }]}>Forgot your password?</Text>
            <Text style={[styles.body, { color: colors.mutedForeground }]}>
              Enter your account email and we will send you a 6-digit code.
            </Text>
            <View style={styles.form}>
              {box({
                value: email,
                onChangeText: setEmail,
                placeholder: 'you@example.com',
                keyboardType: 'email-address',
                autoCapitalize: 'none',
                autoCorrect: false,
                returnKeyType: 'send',
                onSubmitEditing: submitEmail,
              })}
              {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
              <Button label={send.isPending ? 'Sending…' : 'Send code'} onPress={submitEmail} loading={send.isPending} size="lg" />
            </View>
          </>
        ) : step === 'code' ? (
          <>
            <Text style={[styles.title, { color: colors.foreground }]}>Check your email</Text>
            <OtpCodeStep
              email={email.trim()}
              purpose="reset_password"
              submitLabel="Verify code"
              onVerified={(result) => {
                if (!result.grant) return
                setGrant(result.grant)
                setStep('password')
              }}
            />
          </>
        ) : (
          <>
            <Text style={[styles.title, { color: colors.foreground }]}>Choose a new password</Text>
            <Text style={[styles.body, { color: colors.mutedForeground }]}>
              Your code is confirmed. Enter your new password twice.
            </Text>
            <View style={styles.form}>
              {box({
                value: password,
                onChangeText: setPassword,
                placeholder: 'New password (8+ characters)',
                secureTextEntry: true,
                autoComplete: 'new-password',
              })}
              {box({
                value: confirm,
                onChangeText: setConfirm,
                placeholder: 'Confirm new password',
                secureTextEntry: true,
                autoComplete: 'new-password',
                returnKeyType: 'go',
                onSubmitEditing: submitPassword,
              })}
              {error ? <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text> : null}
              <Button label={reset.isPending ? 'Updating…' : 'Update password'} onPress={submitPassword} loading={reset.isPending} size="lg" />
            </View>
          </>
        )}

        <Button label="Back to sign in" variant="ghost" onPress={() => router.back()} />
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.lg },
  title: { fontSize: 26, fontFamily: fonts.display },
  body: { fontSize: 14.5, fontFamily: fonts.sans, lineHeight: 21 },
  form: { gap: spacing.lg },
  inputWrap: { borderRadius: radius.md, borderWidth: 1, paddingHorizontal: spacing.lg, minHeight: 52, justifyContent: 'center' },
  input: { fontSize: 15, fontFamily: fonts.sans, paddingVertical: spacing.md },
  error: { fontSize: 13, fontFamily: fonts.sansMedium },
})
