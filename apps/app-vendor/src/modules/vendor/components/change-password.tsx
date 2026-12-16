import { useState } from 'react'
import { View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { ActionBar, Btn, Field, LinkBtn, SquareBtn, Txt, authService, toast } from '@avdan/mobile'

import { useOnline } from '../hooks/use-account'
import { ProfileFrame } from './profile-kit'

const MIN_LENGTH = 8

/** Change password: same service and rules as the shared screen, drawn to the vendor design. */
export function ChangePassword() {
  const router = useRouter()
  const online = useOnline()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string; server?: string }>({})

  const { mutate, isPending } = useMutation({
    mutationFn: authService.changePassword,
    onSuccess: () => {
      toast.success('Password changed')
      router.back()
    },
    onError: (e: Error) => setErrors({ server: e.message }),
  })

  const submit = () => {
    const found: typeof errors = {}
    if (!current) found.current = 'Enter your current password.'
    if (next.length < MIN_LENGTH) found.next = `Use at least ${MIN_LENGTH} characters.`
    else if (next === current) found.next = 'Choose a password different from the current one.'
    if (next !== confirm) found.confirm = 'The new passwords do not match.'
    setErrors(found)
    if (Object.keys(found).length > 0) return
    mutate({ current_password: current, new_password: next })
  }

  const secure = !show
  const clear = () => setErrors({})

  return (
    <ProfileFrame
      title="Change password"
      footer={
        <ActionBar>
          <Btn label="Save password" busy={isPending} busyLabel="Saving" disabled={!online} onPress={submit} />
        </ActionBar>
      }
    >
      <Field
        label="Current password"
        icon="lock"
        value={current}
        onChangeText={(v) => { setCurrent(v); clear() }}
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="password"
        placeholder="Enter current password"
        error={errors.current ?? errors.server}
        right={<SquareBtn icon="eye" label={show ? 'Hide passwords' : 'Show passwords'} size={19} onPress={() => setShow((s) => !s)} />}
      />
      <Field
        label="New password"
        icon="lock"
        value={next}
        onChangeText={(v) => { setNext(v); clear() }}
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="newPassword"
        placeholder="Create a password"
        error={errors.next}
      />
      <Txt variant="caption" color={next.length >= MIN_LENGTH ? 'green' : 'muted'}>
        {next.length >= MIN_LENGTH ? 'Done: ' : ''}At least {MIN_LENGTH} characters
      </Txt>
      <Field
        label="Confirm password"
        icon="lock"
        value={confirm}
        onChangeText={(v) => { setConfirm(v); clear() }}
        secureTextEntry={secure}
        autoCapitalize="none"
        autoCorrect={false}
        textContentType="newPassword"
        placeholder="Repeat new password"
        error={errors.confirm}
      />
      <View style={{ alignItems: 'flex-start' }}>
        <LinkBtn label="Forgot your password?" size={14} onPress={() => router.push('/forgot-password' as Href)} />
      </View>
    </ProfileFrame>
  )
}
