import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react-native'
import {
  AuthSplitShell,
  AvdanLogo,
  Button,
  LegalFooter,
  authService,
  fonts,
  radius,
  registerSchema,
  spacing,
  toast,
  useTheme,
} from '@avdan/mobile'

type Field = 'name' | 'email' | 'phone' | 'password' | 'confirmPassword'
const RESEND_SECONDS = 60

function hideEmail(email: string): string {
  const [local, domain] = email.split('@')
  if (!local || !domain) return email
  return `${local[0]}***@${domain}`
}

/** Create-account form, then the 6-digit code the API emails. Mirrors the website's flow. */
export function RegisterFlow({ onBack }: { onBack: () => void }) {
  const [account, setAccount] = useState<{ userId: string; email: string } | null>(null)

  return (
    <AuthSplitShell
      imageSource={require('../../../../assets/brand/auth-hero.jpg')}
      tagline="Join thousands shopping local, delivered fast."
      badges={[
        { value: '500+', label: 'Vendors' },
        { value: '10k+', label: 'Orders delivered' },
      ]}
      onBack={account ? () => setAccount(null) : onBack}
    >
      <AvdanLogo size={28} badge />
      {account ? (
        <CodeStep userId={account.userId} email={account.email} />
      ) : (
        <DetailsStep onCreated={setAccount} />
      )}
    </AuthSplitShell>
  )
}

function DetailsStep({ onCreated }: { onCreated: (a: { userId: string; email: string }) => void }) {
  const { colors } = useTheme()
  const router = useRouter()
  const [values, setValues] = useState<Record<Field, string>>({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  })
  const [showPassword, setShowPassword] = useState(false)
  const [focused, setFocused] = useState<Field | null>(null)
  const [error, setError] = useState<string | null>(null)

  const { mutate, isPending } = useMutation({
    mutationFn: authService.registerCustomer,
    onSuccess: (data, variables) => {
      toast.success('Check your email for the verification code')
      onCreated({ userId: data.user_id, email: variables.email })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  const set = (name: Field) => (text: string) => setValues((v) => ({ ...v, [name]: text }))

  const submit = () => {
    const parsed = registerSchema.safeParse(values)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Check your details')
      return
    }
    setError(null)
    const { name, email, phone, password } = parsed.data
    mutate({ name, email, phone, password })
  }

  const fieldStyle = (name: Field) => [
    styles.inputWrap,
    {
      backgroundColor: colors.card,
      borderColor: focused === name ? colors.primary : colors.border,
      borderWidth: focused === name ? 1.6 : 1,
    },
  ]
  const iconColor = (name: Field) => (focused === name ? colors.primary : colors.subtleForeground)
  const common = (name: Field) => ({
    style: [styles.input, { color: colors.foreground }],
    value: values[name],
    onChangeText: set(name),
    onFocus: () => setFocused(name),
    onBlur: () => setFocused(null),
    placeholderTextColor: colors.subtleForeground,
  })

  return (
    <>
      <Text style={[styles.title, { color: colors.foreground }]}>Create your account</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>Join AVDAN to start ordering</Text>

      <View style={styles.form}>
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Full name</Text>
          <View style={fieldStyle('name')}>
            <User size={18} color={iconColor('name')} />
            <TextInput {...common('name')} placeholder="Ada Obi" autoComplete="name" autoCapitalize="words" returnKeyType="next" />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Email</Text>
          <View style={fieldStyle('email')}>
            <Mail size={18} color={iconColor('email')} />
            <TextInput
              {...common('email')}
              placeholder="you@example.com"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="next"
            />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Phone number</Text>
          <View style={fieldStyle('phone')}>
            <Phone size={18} color={iconColor('phone')} />
            <TextInput {...common('phone')} placeholder="+234 800 000 0000" autoComplete="tel" keyboardType="phone-pad" returnKeyType="next" />
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Password</Text>
          <View style={fieldStyle('password')}>
            <Lock size={18} color={iconColor('password')} />
            <TextInput
              {...common('password')}
              placeholder="At least 8 characters"
              secureTextEntry={!showPassword}
              autoComplete="new-password"
              returnKeyType="next"
            />
            <Pressable
              onPress={() => setShowPassword((v) => !v)}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? (
                <EyeOff size={18} color={colors.subtleForeground} />
              ) : (
                <Eye size={18} color={colors.subtleForeground} />
              )}
            </Pressable>
          </View>
        </View>

        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.foreground }]}>Confirm password</Text>
          <View style={fieldStyle('confirmPassword')}>
            <Lock size={18} color={iconColor('confirmPassword')} />
            <TextInput
              {...common('confirmPassword')}
              placeholder="Re-enter your password"
              secureTextEntry={!showPassword}
              autoComplete="new-password"
              returnKeyType="go"
              onSubmitEditing={submit}
            />
          </View>
        </View>

        {error ? (
          <View style={[styles.errorBox, { backgroundColor: colors.destructiveMuted }]}>
            <Text style={[styles.error, { color: colors.destructive }]}>{error}</Text>
          </View>
        ) : null}

        <Button label={isPending ? 'Creating account…' : 'Create account'} onPress={submit} loading={isPending} size="lg" />
        <LegalFooter />
      </View>

      <Pressable onPress={() => router.replace('/login')} hitSlop={8} style={styles.switch}>
        <Text style={[styles.switchText, { color: colors.mutedForeground }]}>
          Already have an account? <Text style={{ color: colors.primary, fontFamily: fonts.sansSemiBold }}>Sign in</Text>
        </Text>
      </Pressable>
    </>
  )
}

function CodeStep({ userId, email }: { userId: string; email: string }) {
  const { colors } = useTheme()
  const router = useRouter()
  const [code, setCode] = useState('')
  const [seconds, setSeconds] = useState(RESEND_SECONDS)
  const [focused, setFocused] = useState(false)
  const input = useRef<TextInput>(null)

  useEffect(() => {
    if (seconds <= 0) return
    const id = setTimeout(() => setSeconds((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [seconds])

  const verify = useMutation({
    mutationFn: () => authService.verifyOtp({ user_id: userId, otp: code }),
    onSuccess: () => {
      toast.success('Account verified. Please sign in.')
      router.replace('/login')
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const resend = useMutation({
    mutationFn: () => authService.resendOtp(userId),
    onSuccess: () => {
      setSeconds(RESEND_SECONDS)
      toast.success('A new code has been sent')
    },
    onError: (e: Error) => toast.error(e.message),
  })

  return (
    <>
      <Text style={[styles.title, { color: colors.foreground }]}>Verify your email</Text>
      <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
        Enter the 6-digit code we sent to {hideEmail(email)}
      </Text>

      <View style={styles.form}>
        <TextInput
          ref={input}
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
              borderColor: focused ? colors.primary : colors.border,
              borderWidth: focused ? 1.6 : 1,
            },
          ]}
        />
        <Button
          label={verify.isPending ? 'Verifying…' : 'Verify account'}
          onPress={() => verify.mutate()}
          loading={verify.isPending}
          disabled={code.length !== 6}
          size="lg"
        />
        <Pressable
          onPress={() => resend.mutate()}
          disabled={seconds > 0 || resend.isPending}
          hitSlop={8}
          style={styles.switch}
        >
          <Text style={[styles.switchText, { color: seconds > 0 ? colors.subtleForeground : colors.primary }]}>
            {seconds > 0 ? `Resend code in ${seconds}s` : 'Resend code'}
          </Text>
        </Pressable>
      </View>
    </>
  )
}

const styles = StyleSheet.create({
  title: { fontSize: 24, fontFamily: fonts.display, marginTop: spacing.lg },
  subtitle: { fontSize: 14, fontFamily: fonts.sans, lineHeight: 20, marginTop: 2 },
  form: { gap: spacing.lg, marginTop: spacing.lg },
  field: { gap: spacing.sm },
  label: { fontSize: 13, fontFamily: fonts.sansSemiBold, letterSpacing: 0.2 },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    minHeight: 52,
  },
  input: { flex: 1, fontSize: 15, fontFamily: fonts.sans, paddingVertical: spacing.md },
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
  switch: { alignSelf: 'center', paddingVertical: spacing.sm },
  switchText: { fontSize: 13.5, fontFamily: fonts.sans },
})
