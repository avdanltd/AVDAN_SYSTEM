import { useState } from 'react'
import { Linking, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  ActionBar,
  Btn,
  EmptyBlock,
  Field,
  LinkBtn,
  MenuRow,
  Notice,
  Sheet,
  Txt,
  openLegal,
  toast,
} from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

import { useDeleteAccount, useOnline } from '../hooks/use-account'
import { ProfileFrame } from './profile-kit'

/**
 * Delete account. Distinct from sign out: it needs the password, and success is only reported
 * after the server has actually removed the account. The server refuses while orders are in
 * progress or the wallet still holds money, and says why; that message is shown as is.
 */
export function DeleteAccount() {
  const router = useRouter()
  const online = useOnline()
  const [confirming, setConfirming] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)

  const del = useDeleteAccount(() => {
    toast.success('Account deleted', 'Your account has been removed.')
    router.replace('/login')
  })

  const close = () => {
    if (del.isPending) return
    setConfirming(false)
    setPassword('')
    setError(null)
  }

  return (
    <ProfileFrame
      title="Delete account"
      bell={false}
      footer={
        <ActionBar>
          <Btn label="Continue" variant="danger" disabled={!online} onPress={() => setConfirming(true)} />
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Keep my account" size={15} onPress={() => router.back()} />
          </View>
        </ActionBar>
      }
    >
      <EmptyBlock
        icon="trash"
        tone="danger"
        title="Delete your account?"
        text="This removes your sign-in and personal details and signs you out for good. Order and payment records are kept as the law requires, without your personal details."
      />
      <Notice tone="danger">
        This cannot be undone. Finish any open orders and withdraw your available balance first, or the account cannot be deleted.
      </Notice>
      <View>
        <MenuRow icon="shield" label="Read the privacy policy" onPress={() => openLegal('privacy')} />
        <MenuRow icon="help" label="Talk to support" onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAILS.business}`)} />
      </View>

      <Sheet visible={confirming} title="Confirm deletion" onClose={close}>
        <Txt color="muted">To confirm, enter your current password. Nothing is deleted until we confirm it with the server.</Txt>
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
          busy={del.isPending}
          busyLabel="Deleting"
          disabled={!password || !online}
          onPress={() => del.mutate(password, { onError: (e: Error) => setError(e.message) })}
        />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Keep my account" size={15} onPress={close} />
        </View>
      </Sheet>
    </ProfileFrame>
  )
}
