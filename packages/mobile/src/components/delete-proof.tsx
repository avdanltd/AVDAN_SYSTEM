import { useEffect, useState } from 'react'
import { View } from 'react-native'

import { authService, type DeleteProof } from '../auth/services/auth.service'
import { useDesign } from '../design/context'
import { Field, LinkBtn } from '../design/primitives'
import { Txt } from '../design/text'
import { CodeInput } from './code-input'

interface Props {
  /** The proof typed so far, or null while it is not complete. */
  onChange: (proof: DeleteProof | null) => void
  /** A refusal from the server, shown under the input. */
  error?: string
  onEdit?: () => void
}

/**
 * Asks the person to confirm deleting their account: with their password, or, for people who sign
 * in with an emailed code and never set one, with a 6-digit code sent to their email. Stores need
 * deletion to work for everyone, so the code route is offered right under the password box.
 */
export function DeleteProofField({ onChange, error, onEdit }: Props) {
  const { t } = useDesign()
  const [mode, setMode] = useState<'password' | 'code'>('password')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)

  useEffect(() => {
    if (mode === 'password') onChange(password ? { password } : null)
    else onChange(code.length === 6 ? { code } : null)
  }, [mode, password, code, onChange])

  const sendCode = async () => {
    setSending(true)
    setSendError(null)
    try {
      await authService.requestDeleteCode()
      setSent(true)
    } catch (e) {
      setSendError(e instanceof Error ? e.message : 'We could not send the code. Please try again.')
    } finally {
      setSending(false)
    }
  }

  if (mode === 'password') {
    return (
      <View style={{ gap: 10 }}>
        <Field
          label="Password"
          icon="lock"
          value={password}
          onChangeText={(v) => {
            setPassword(v)
            onEdit?.()
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Enter password"
          error={error}
        />
        <LinkBtn
          label="No password? Email me a code instead"
          size={14}
          onPress={() => {
            setMode('code')
            if (!sent) void sendCode()
          }}
        />
      </View>
    )
  }

  return (
    <View style={{ gap: 10 }}>
      <Txt color="muted">
        {sending ? 'Sending a code to your email…' : sent ? 'We emailed a 6-digit code to your account email. Enter it here.' : 'We could not send the code yet.'}
      </Txt>
      <CodeInput
        value={code}
        onChange={(v) => {
          setCode(v)
          onEdit?.()
        }}
        invalid={Boolean(error)}
        autoFocus
      />
      {error || sendError ? <Txt style={{ color: t.red }} variant="small">{error ?? sendError}</Txt> : null}
      <View style={{ flexDirection: 'row', gap: 18 }}>
        <LinkBtn label={sending ? 'Sending…' : 'Send a new code'} size={14} onPress={() => void sendCode()} />
        <LinkBtn label="Use my password" size={14} onPress={() => setMode('password')} />
      </View>
    </View>
  )
}
