import { useState } from 'react'
import { useRouter } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { Btn, Field, Notice, SquareBtn, Txt, authService, toast, useDesign } from '@avdan/mobile'

import { ScreenFrame } from '@/components/screen-frame'

type Key = 'current' | 'next' | 'confirm'

export function ChangePassword() {
  const router = useRouter()
  const { t } = useDesign()
  const [values, setValues] = useState<Record<Key, string>>({ current: '', next: '', confirm: '' })
  const [show, setShow] = useState<Record<Key, boolean>>({ current: false, next: false, confirm: false })
  const [error, setError] = useState<string | null>(null)

  const change = useMutation({
    mutationFn: authService.changePassword,
    networkMode: 'always',
    onSuccess: () => {
      toast.success('Password changed')
      router.back()
    },
    onError: (e: Error) => setError(e.message || 'Could not change your password. Please try again.'),
  })

  const submit = () => {
    if (!values.current) return setError('Enter your current password.')
    if (values.next.length < 8) return setError('Use at least 8 characters for the new password.')
    if (values.next !== values.confirm) return setError('The new passwords do not match.')
    setError(null)
    change.mutate({ current_password: values.current, new_password: values.next })
  }

  const field = (key: Key, label: string) => (
    <Field
      label={label}
      value={values[key]}
      onChangeText={(v) => { setValues((all) => ({ ...all, [key]: v })); setError(null) }}
      secureTextEntry={!show[key]}
      autoCapitalize="none"
      autoCorrect={false}
      textContentType={key === 'current' ? 'password' : 'newPassword'}
      right={
        <SquareBtn
          icon="eye"
          size={20}
          label={show[key] ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          color={show[key] ? t.blue : t.ink}
          onPress={() => setShow((all) => ({ ...all, [key]: !all[key] }))}
        />
      }
    />
  )

  return (
    <ScreenFrame title="Change password">
      <Txt variant="small" color="muted">Choose a strong password for your rider account.</Txt>
      {error ? <Notice tone="danger" icon="alert">{error}</Notice> : null}
      {field('current', 'Current password')}
      {field('next', 'New password')}
      <Txt variant="caption" color="muted">Use at least 8 characters.</Txt>
      {field('confirm', 'Confirm new password')}
      <Btn label="Save password" busy={change.isPending} busyLabel="Saving…" onPress={submit} />
    </ScreenFrame>
  )
}
