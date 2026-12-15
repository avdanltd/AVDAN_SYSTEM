import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'
import { authService, type OtpPurpose, type OtpVerifyResponse } from '../auth/services/auth.service'
import { toast } from '../lib/toast'
import { Button } from './ui'

const RESEND_SECONDS = 60

function hideEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return email
  return `${local[0]}***@${domain}`
}

interface OtpCodeStepProps {
  email: string
  purpose: OtpPurpose
  /** Called with the API's answer once the code is right. */
  onVerified: (result: OtpVerifyResponse) => void | Promise<void>
  submitLabel?: string
}

/** The one place a person types an emailed 6-digit code: sign-up, code sign-in and password
 *  reset all use it. A wrong code shows the API's message and leaves resend available once the
 *  timer runs out; the API enforces its own rate limits on top. */
export function OtpCodeStep({ email, purpose, onVerified, submitLabel = 'Verify' }: OtpCodeStepProps) {
  const { colors } = useTheme()
  const [code, setCode] = useState('')
  const [seconds, setSeconds] = useState(RESEND_SECONDS)
  const [focused, setFocused] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (seconds <= 0) return
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [seconds])

  const verify = useMutation({
    mutationFn: () => authService.verifyOtp({ email, purpose, code }),
    onSuccess: (result) => {
      setError(null)
      return onVerified(result)
    },
    onError: (e: Error) => setError(e.message),
  })

  const resend = useMutation({
    mutationFn: () => authService.requestOtp(email, purpose),
    onSuccess: () => {
      setSeconds(RESEND_SECONDS)
      setCode('')
      setError(null)
      toast.success('A new code has been sent')
    },
    onError: (e: Error) => setError(e.message),
  })

  return (
    <View style={styles.wrap}>
      <Text style={[styles.hint, { color: colors.mutedForeground }]}>
        Enter the 6-digit code we sent to {hideEmail(email)}
      </Text>
      <TextInput
        value={code}
        onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="••••••"
        placeholderTextColor={colors.subtleForeground}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={6}
        autoFocus
        accessibilityLabel="Verification code"
        style={[
          styles.code,
          {
            color: colors.foreground,
            backgroundColor: colors.card,
            borderColor: error ? colors.destructive : focused ? colors.primary : colors.border,
            borderWidth: focused || error ? 1.6 : 1,
          },
        ]}
      />
      {error ? (
        <View style={[styles.errorBox, { backgroundColor: colors.destructiveMuted }]}>
          <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text>
        </View>
      ) : null}
      <Button
        label={verify.isPending ? 'Verifying…' : submitLabel}
        onPress={() => verify.mutate()}
        loading={verify.isPending}
        disabled={code.length !== 6}
        size="lg"
      />
      <Pressable
        onPress={() => resend.mutate()}
        disabled={seconds > 0 || resend.isPending}
        hitSlop={8}
        style={styles.resend}
      >
        <Text style={[styles.resendText, { color: seconds > 0 ? colors.subtleForeground : colors.primary }]}>
          {seconds > 0 ? `Resend code in ${seconds}s` : 'Resend code'}
        </Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.lg },
  hint: { fontSize: 14, fontFamily: fonts.sans, lineHeight: 20 },
  code: {
    borderRadius: radius.md,
    minHeight: 60,
    textAlign: 'center',
    fontSize: 26,
    letterSpacing: 10,
    fontFamily: fonts.sansSemiBold,
  },
  errorBox: { paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radius.md },
  error: { fontSize: 13, fontFamily: fonts.sansMedium, lineHeight: 18 },
  resend: { alignSelf: 'center', paddingVertical: spacing.sm },
  resendText: { fontSize: 13.5, fontFamily: fonts.sans },
})
