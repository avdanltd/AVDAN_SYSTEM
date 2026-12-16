import { useRef, useState, type ComponentRef } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'

import { useDesign } from '../../design/context'
import { Btn, LinkBtn, Notice } from '../../design/primitives'
import { Txt } from '../../design/text'
import { toast } from '../../lib/toast'
import { useCountdown } from '../hooks/use-countdown'
import { CODE_LENGTH, RESEND_SECONDS, resendClock } from '../lib/sign-in'
import { authService, type OtpPurpose, type OtpVerifyResponse } from '../services/auth.service'

interface CodeError {
  text: string
  /** The account cannot sign in: amber, not red. */
  inactive: boolean
}

/** How one app words and lays out the code step. */
export interface CodeStepStyle {
  /** Extra sentence after "Enter the six-digit code sent to …". */
  hint?: string
  inputLabel?: string
  /** Wording for a refused code. Defaults to the API's own message. */
  describeError?: (e: Error) => CodeError
  /** Put the submit button above "Change email / Resend" instead of below. */
  submitFirst?: boolean
  /** The resend countdown as bold blue text instead of a muted caption. */
  boldCountdown?: boolean
}

interface Props extends CodeStepStyle {
  email: string
  purpose: OtpPurpose
  /** Called with the API's answer once the code is accepted. */
  onVerified: (result: OtpVerifyResponse) => void | Promise<void>
  submitLabel: string
  onChangeEmail?: () => void
}

const plainError = (e: Error): CodeError => ({ text: e.message || 'That code is incorrect. Try again.', inactive: false })

function hideEmail(email: string): string {
  const [local, domain] = email.split('@')
  return local && domain ? `${local[0]}***@${domain}` : email
}

/**
 * Six boxes over one hidden input, so the OS can autofill the emailed code (`oneTimeCode`) and a
 * pasted code lands in full; only digits are kept. Resend counts down 60s. A wrong or expired
 * code shows the API's own message and keeps resend within reach; a code is emailed, never a
 * link, and nothing here ever shows or stores a token.
 */
export function CodeBoxes({
  email, purpose, onVerified, submitLabel, onChangeEmail,
  hint, inputLabel = 'Verification code', describeError = plainError, submitFirst, boldCountdown,
}: Props) {
  const { t } = useDesign()
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const [code, setCode] = useState('')
  const [seconds, setSeconds] = useCountdown(RESEND_SECONDS)
  const [error, setError] = useState<CodeError | null>(null)

  const verify = useMutation({
    mutationFn: () => authService.verifyOtp({ email, purpose, code }),
    onSuccess: (result) => {
      setError(null)
      return onVerified(result)
    },
    onError: (e: Error) => setError(describeError(e)),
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

  const ready = code.length === CODE_LENGTH
  const submit = () => {
    if (ready && !verify.isPending) verify.mutate()
  }

  const button = <Btn label={submitLabel} busy={verify.isPending} busyLabel="Verifying…" disabled={!ready} onPress={submit} />

  return (
    <View style={{ gap: 14 }}>
      <Txt color="muted">
        Enter the six-digit code sent to <Txt bold>{hideEmail(email)}</Txt>.{hint ? ` ${hint}` : ''}
      </Txt>
      <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.row}>
        {Array.from({ length: CODE_LENGTH }, (_, i) => {
          const current = i === code.length && code.length < CODE_LENGTH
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
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, CODE_LENGTH))}
          keyboardType="number-pad"
          autoComplete="one-time-code"
          textContentType="oneTimeCode"
          maxLength={CODE_LENGTH}
          autoFocus
          accessibilityLabel={inputLabel}
          caretHidden
          style={styles.hidden}
          onSubmitEditing={submit}
        />
      </Pressable>
      {error ? <Notice tone={error.inactive ? 'warn' : 'danger'} icon="info">{error.text}</Notice> : null}
      {submitFirst ? button : null}
      <View style={styles.links}>
        {onChangeEmail ? <LinkBtn label="Change email" onPress={onChangeEmail} /> : <View />}
        {seconds <= 0 ? (
          <LinkBtn label={resend.isPending ? 'Sending…' : 'Resend code'} onPress={() => resend.mutate()} />
        ) : boldCountdown ? (
          <Txt bold color="blue" accessibilityLiveRegion="polite" style={{ fontSize: 13 }}>Resend in {resendClock(seconds)}</Txt>
        ) : (
          <Txt variant="caption" color="muted" accessibilityLiveRegion="polite">Resend in {resendClock(seconds)}</Txt>
        )}
      </View>
      {submitFirst ? null : button}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 7 },
  box: { flex: 1, height: 60, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  hidden: { position: 'absolute', opacity: 0, width: '100%', height: '100%' },
  links: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
})
