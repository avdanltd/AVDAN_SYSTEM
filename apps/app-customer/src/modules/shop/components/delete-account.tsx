import { useState } from 'react'
import { Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ActionBar,
  Btn,
  EmptyBlock,
  Field,
  LinkBtn,
  MenuRow,
  Notice,
  Sheet,
  Toolbar,
  Txt,
  authService,
  secureStorage,
  toast,
  useAuthStore,
  useDesign,
} from '@avdan/mobile'

import { SITE_URL, SUPPORT_MAILTO } from '../lib/links'

const EDGE = 18

/**
 * "Delete my account", required in-app by both stores. The server refuses deletion while orders
 * are in progress or a wallet still holds money, and says why; that message is shown as is.
 */
export function DeleteAccount() {
  const { t } = useDesign()
  const router = useRouter()
  const queryClient = useQueryClient()
  const clearUser = useAuthStore((s) => s.clearUser)
  const [confirming, setConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const { mutate, isPending } = useMutation({
    mutationFn: () => authService.deleteAccount(password),
    onSuccess: async () => {
      toast.success('Account deleted', 'Your account has been removed.')
      await secureStorage.clear()
      clearUser()
      queryClient.clear()
      router.replace('/login')
    },
    onError: (e: Error) => setError(e.message),
  })

  const close = () => {
    setConfirming(false)
    setPassword('')
    setError(null)
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Delete account" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <EmptyBlock
          icon="trash"
          tone="danger"
          title="Delete your account?"
          text="This removes your name, email and phone and signs you out for good. Order and payment records are kept as the law requires, without your personal details."
        />
        <Notice tone="danger">This action cannot be undone. Check any open orders or disputes before continuing.</Notice>
        <View>
          <MenuRow icon="shield" label="Read the privacy policy" onPress={() => void Linking.openURL(`${SITE_URL}/privacy`)} />
          <MenuRow icon="help" label="Talk to support" onPress={() => void Linking.openURL(SUPPORT_MAILTO)} />
        </View>
      </ScrollView>
      <ActionBar>
        <Btn label="Continue" variant="danger" onPress={() => setConfirming(true)} />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Keep my account" size={15} onPress={() => router.back()} />
        </View>
      </ActionBar>

      <Sheet visible={confirming} title="Confirm deletion" onClose={close}>
        <Txt color="muted">To confirm, enter your current password.</Txt>
        <Field
          label="Password"
          icon="lock"
          value={password}
          onChangeText={(v) => {
            setPassword(v)
            setError(null)
          }}
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="Enter password"
          error={error ?? undefined}
        />
        <Btn
          label="Permanently delete account"
          variant="danger"
          busy={isPending}
          busyLabel="Deleting"
          disabled={!password}
          onPress={() => mutate()}
        />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Keep my account" size={15} onPress={close} />
        </View>
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 8, paddingBottom: 30, gap: 16 },
})
