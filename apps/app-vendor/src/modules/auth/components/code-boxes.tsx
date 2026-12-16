import { useEffect, useRef, useState, type ComponentRef } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { ApiClientError, Btn, LinkBtn, Notice, Txt, authService, toast, useDesign, type OtpPurpose, type OtpVerifyResponse } from '@avdan/mobile'

import { describeLoginError } from '../lib/login-errors'

const LENGTH = 6
const RESEND_SECONDS = 60

const clock = (s: number) => `00:${String(s).padStart(2, '0')}`

interface Props {
  email: string
  purpose: OtpPurpose
  /** Called with the API's answer once the code is accepted. */
  onVerified: (result: OtpVerifyResponse) => void | Promise<void>
  submitLabel: string
  onChangeEmail?: () => void
}

/**
 * Six boxes over one hidden input, so the OS can autofill the emailed code (`oneTimeCode`) and a
 * pasted code lands in full; only digits are kept. Resend counts down 60s. A wrong or expired
 * code shows the API's own message and keeps resend within reach; a code is emailed, never a
 * link, and nothing here ever shows or stores a token.
 */
export function CodeBoxes({ email, purpose, onVerified, submitLabel, onChangeEmail }: Props) {
  const { t } = useDesign()
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const [code, setCode] = useState('')
  const [seconds, setSeconds] = useState(RESEND_SECONDS)
  const [error, setError] = useState<{ text: string; inactive: boolean } | null>(null)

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
    onError: (e: Error) => {
      const code = e instanceof ApiClientError ? e.code : undefined
      const p = describeLoginError({ code, message: e.message })
      setError({ text: p.inactive ? p.text : e.message || 'That code is incorrect. Try again.', inactive: p.inactive })
    },
  })

  const resend = useMutation({
    mutationFn: () => authService.requestOtp(email, purpose),
    onSuccess: () => {
      setSeconds(RESEND_SECONDS)
      setCode('')
      setError(null)
      toast.success('A new code has been sent')
    },
    onError: (e: Error) => setError({ text: e.message, inactive: false }),
  })

  const ready = code.length === LENGTH
  const submit = () => {
    if (ready && !verify.isPending) verify.mutate()
  }
  const masked = (() => {
    const [local, domain] = email.split('@')
    return local && domain ? `${local[0]}***@${domain}` : email
  })()

  return (
    <View style={{ gap: 14 }}>
      <Txt color="muted">
        Enter the six-digit code sent to <Txt bold>{masked}</Txt>. You can paste the full code.
      </Txt>
      <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.row}>
        {Array.from({ length: LENGTH }, (_, i) => {
          const current = i === code.length && code.length < LENGTH
          return (
            <View
              key={i}
              style={[styles.box, { borderColor: current ? t.primary : error ? t.red : t.line, backgroundColor: t.bg, borderWidth: current ? 2 : 1 }]}
            >
              <Txt bold style={{ fontSize: 23 }}>{code[i] ?? ''}</Txt>
            </View>
          )
        })}
        <TextInput
          ref={input}
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, LENGTH))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={LENGTH}
          autoFocus
          accessibilityLabel="Six-digit verification code"
          caretHidden
          style={styles.hidden}
          onSubmitEditing={submit}
        />
      </Pressable>
      {error ? <Notice tone={error.inactive ? 'warn' : 'danger'} icon="info">{error.text}</Notice> : null}
      <Btn label={submitLabel} busy={verify.isPending} busyLabel="Verifying…" disabled={!ready} onPress={submit} />
      <View style={styles.links}>
        {onChangeEmail ? <LinkBtn label="Change email" onPress={onChangeEmail} /> : <View />}
        {seconds > 0 ? (
          <Txt bold color="blue" accessibilityLiveRegion="polite" style={{ fontSize: 13 }}>Resend in {clock(seconds)}</Txt>
        ) : (
          <LinkBtn label={resend.isPending ? 'Sending…' : 'Resend code'} onPress={() => resend.mutate()} />
        )}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 7 },
  box: { flex: 1, height: 60, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  hidden: { position: 'absolute', opacity: 0, width: '100%', height: '100%' },
  links: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
})
