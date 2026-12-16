import { View } from 'react-native'
import { Btn, Sheet, Txt } from '@avdan/mobile'

import { useSignOut } from '../hooks/use-sign-out'

/**
 * "Sign out?" confirmation. Profile opens it from its Sign out row; the account gate screens
 * use it too. Signing out is never blocked (see `useSignOut`).
 */
export function SignOutSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { signOut, busy } = useSignOut()
  return (
    <Sheet visible={visible} title="Sign out?" onClose={onClose}>
      <Txt color="muted">You will stop receiving new order alerts until you sign in again.</Txt>
      <View style={{ gap: 8 }}>
        <Btn label="Sign out" variant="danger" busy={busy} busyLabel="Signing out…" onPress={() => void signOut()} />
        <Btn label="Stay signed in" variant="secondary" disabled={busy} onPress={onClose} />
      </View>
    </Sheet>
  )
}
