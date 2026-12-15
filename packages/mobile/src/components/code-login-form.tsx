import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { Mail } from 'lucide-react-native'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'
import { authService } from '../auth/services/auth.service'
import { useStartSession } from '../auth/hooks/use-login'
import { Button } from './ui'
import { OtpCodeStep } from './otp-code-step'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Sign in with a code from email instead of a password: email, then the code. Every app's login
 *  screen offers it next to the password form. */
export function CodeLoginForm({ onUsePassword }: { onUsePassword: () => void }) {
  const { colors } = useTheme()
  const startSession = useStartSession()
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [focused, setFocused] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const send = useMutation({
    mutationFn: (value: string) => authService.requestOtp(value, 'login'),
    onSuccess: (_d, value) => setSentTo(value),
    onError: (e: Error) => setError(e.message),
  })

  const submit = () => {
    const value = email.trim()
    if (!EMAIL_PATTERN.test(value)) return setError('Enter a valid email address.')
    setError(null)
    send.mutate(value)
  }

  return (
    <View style={styles.form}>
      {sentTo ? (
        <>
          <OtpCodeStep email={sentTo} purpose="login" submitLabel="Sign in" onVerified={startSession} />
          <Pressable onPress={() => setSentTo(null)} hitSlop={8} style={styles.link}>
            <Text style={[styles.linkText, { color: colors.mutedForeground }]}>Use a different email</Text>
          </Pressable>
        </>
      ) : (
        <>
          <Text style={[styles.hint, { color: colors.mutedForeground }]}>
            Enter your email and we will send you a 6-digit code to sign in. No password needed.
          </Text>
          <View
            style={[
              styles.inputWrap,
              {
                backgroundColor: colors.card,
                borderColor: focused ? colors.primary : colors.border,
                borderWidth: focused ? 1.6 : 1,
              },
            ]}
          >
            <Mail size={18} color={focused ? colors.primary : colors.subtleForeground} />
            <TextInput
              style={[styles.input, { color: colors.foreground }]}
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              placeholder="you@example.com"
              placeholderTextColor={colors.subtleForeground}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="send"
              onSubmitEditing={submit}
            />
          </View>
          {error ? (
            <View style={[styles.errorBox, { backgroundColor: colors.destructiveMuted }]}>
              <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text>
            </View>
          ) : null}
          <Button label={send.isPending ? 'Sending…' : 'Send code'} onPress={submit} loading={send.isPending} size="lg" />
        </>
      )}
      <Pressable onPress={onUsePassword} hitSlop={8} style={styles.link}>
        <Text style={[styles.linkText, { color: colors.primary }]}>Sign in with a password instead</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  form: { gap: spacing.lg },
  hint: { fontSize: 14, fontFamily: fonts.sans, lineHeight: 20 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    minHeight: 52,
  },
  input: { flex: 1, fontSize: 15, fontFamily: fonts.sans, paddingVertical: spacing.md },
  errorBox: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md },
  error: { fontSize: 13, fontFamily: fonts.sansMedium, lineHeight: 18 },
  link: { alignSelf: 'center', paddingVertical: spacing.sm },
  linkText: { fontSize: 13.5, fontFamily: fonts.sansSemiBold },
})
