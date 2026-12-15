import { useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useMutation } from '@tanstack/react-query'
import { ActionBar, Btn, Field, LinkBtn, SquareBtn, Toolbar, Txt, authService, toast, useDesign } from '@avdan/mobile'

const EDGE = 18
const MIN_LENGTH = 8

/** Customer change-password screen. Same service and rules as the shared one, drawn to the design. */
export function ChangePassword() {
  const { t } = useDesign()
  const router = useRouter()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const { mutate, isPending } = useMutation({
    mutationFn: authService.changePassword,
    onSuccess: () => {
      toast.success('Password changed')
      router.back()
    },
    onError: (e: Error) => toast.error('Could not change password', e.message),
  })

  const submit = () => {
    if (!current) return setError('Enter your current password.')
    if (next.length < MIN_LENGTH) return setError(`Use at least ${MIN_LENGTH} characters for the new password.`)
    if (next !== confirm) return setError('The new passwords do not match.')
    setError(null)
    mutate({ current_password: current, new_password: next })
  }

  const reveal = (
    <SquareBtn icon="eye" label={show ? 'Hide passwords' : 'Show passwords'} size={19} onPress={() => setShow((s) => !s)} />
  )
  const secure = !show

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Change password" onBack={() => router.back()} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Field
            label="Current password"
            icon="lock"
            value={current}
            onChangeText={setCurrent}
            secureTextEntry={secure}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="password"
            placeholder="Enter current password"
            right={reveal}
          />
          <Field
            label="New password"
            icon="lock"
            value={next}
            onChangeText={setNext}
            secureTextEntry={secure}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            placeholder="Create a password"
          />
          <View style={{ gap: 6 }}>
            <Txt variant="caption" color={next.length >= MIN_LENGTH ? 'green' : 'muted'}>
              {next.length >= MIN_LENGTH ? 'Done: ' : ''}At least {MIN_LENGTH} characters
            </Txt>
          </View>
          <Field
            label="Confirm password"
            icon="lock"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry={secure}
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="newPassword"
            placeholder="Repeat new password"
            error={error ?? undefined}
          />
          <View style={{ alignItems: 'flex-start' }}>
            <LinkBtn label="Forgot your password?" size={14} onPress={() => router.push('/forgot-password' as Href)} />
          </View>
        </ScrollView>
        <ActionBar>
          <Btn label="Save password" busy={isPending} busyLabel="Saving" onPress={submit} />
        </ActionBar>
      </KeyboardAvoidingView>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 8, paddingBottom: 26, gap: 16 },
})
