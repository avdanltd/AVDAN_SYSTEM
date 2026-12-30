import { useState } from 'react'
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import Constants from 'expo-constants'
import {
  BlockTitle, Box, Btn, DeleteProofField, Icon, Notice, Pill, Sheet, Txt, authService, initials, openLegal,
  secureStorage, toast, useAuthStore, useDesign, useSession, useTheme, useUnreadNotifications, type DeleteProof, type IconName,
} from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

import { ErrorCard, LoadingBlocks } from '@/components/screen-frame'
import { useSignOut } from '@/modules/auth/hooks/use-sign-out'
import { stopLocationUpdates } from '@/modules/auth/lib/stop-location'
import { useRiderProfile } from '../hooks/use-availability'
import { usePayoutAccount } from '../hooks/use-payout'

type SheetName = 'signout' | 'delete' | 'help' | null

/** The API stores vehicle types in lowercase. */
const capitalize = (s: string | null | undefined) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : null)

export function Profile() {
  const { user } = useSession()
  const { t } = useDesign()
  const { preference } = useTheme()
  const router = useRouter()
  const rider = useRiderProfile()
  const { data: payout } = usePayoutAccount()
  const { data: unread } = useUnreadNotifications()
  const [sheet, setSheet] = useState<SheetName>(null)
  const { signOut, busy } = useSignOut()

  const themeLabel = preference === 'system' ? 'System' : preference === 'dark' ? 'Dark' : 'Light'
  const reviews = rider.data?.review_count ?? 0
  const version = Constants.expoConfig?.version
  const close = () => setSheet(null)

  if (!rider.data && (rider.isLoading || rider.isError)) {
    return (
      <View style={styles.container}>
        {rider.isLoading ? <LoadingBlocks /> : <ErrorCard onRetry={() => void rider.refetch()} />}
      </View>
    )
  }

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Box style={styles.identity}>
        <View style={[styles.avatar, { backgroundColor: t.faint, borderColor: t.line }]}>
          <Txt bold color="blue" style={{ fontSize: 22, lineHeight: 28 }}>{initials(user?.name)}</Txt>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt variant="section">{user?.name ?? 'Rider'}</Txt>
          <Txt variant="caption" color="muted">AVDAN Rider</Txt>
          <View style={styles.pills}>
            <Pill label={rider.data?.online ? 'Online' : 'Offline'} tone={rider.data?.online ? 'ok' : 'soft'} />
            {user?.status === 'active' ? <Pill label="Verified" tone="ok" icon="check" /> : null}
          </View>
        </View>
      </Box>

      <BlockTitle title="Account" />
      <Box style={{ paddingVertical: 4 }}>
        <Fact label="Email" value={user?.email ?? '—'} />
        <Fact label="Phone" value={user?.phone ?? 'Not set'} />
        <Fact
          label="Rating"
          value={reviews > 0 ? `${(rider.data?.rating ?? 0).toFixed(1)} · ${reviews} ${reviews === 1 ? 'rating' : 'ratings'}` : 'No ratings yet'}
        />
        <Fact label="Vehicle type" value={capitalize(rider.data?.vehicle_type) ?? 'Not set'} last />
      </Box>

      <BlockTitle title="Settings" />
      <Box style={styles.list}>
        <Row icon="pen" label="Edit profile" onPress={() => router.push('/profile/edit')} />
        <Row icon="lock" label="Change password" onPress={() => router.push('/profile/password')} />
        <Row icon="bell" label="Notifications" value={unread ? `${unread} new` : undefined} onPress={() => router.push('/profile/notifications' as Href)} />
        <Row icon="mail" label="Chat with support" onPress={() => router.push('/profile/support-chat' as Href)} />
        <Row icon="moon" label="Appearance" value={themeLabel} onPress={() => router.push('/profile/appearance')} />
        <Row
          icon="bank"
          label="Payout account"
          value={payout ? (payout.has_payout_account ? (payout.bank_name ?? 'Added') : 'Not set') : undefined}
          onPress={() => router.push('/profile/payout')}
        />
        <Row icon="wallet" label="Earnings" onPress={() => router.push('/profile/earnings')} last />
      </Box>

      <BlockTitle title="Support & legal" />
      <Box style={styles.list}>
        <Row icon="help" label="Need help?" onPress={() => setSheet('help')} />
        <Row icon="shield" label="Privacy policy" onPress={() => openLegal('privacy')} />
        <Row icon="book" label="Terms of service" onPress={() => openLegal('terms')} />
        <Row icon="trash" label="Delete my account" onPress={() => setSheet('delete')} last />
      </Box>

      <Btn label="Sign out" icon="logout" variant="danger" onPress={() => setSheet('signout')} />

      <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>
        Your location is only shared while you are online.{version ? `\nVersion ${version}` : ''}
      </Txt>

      <Sheet visible={sheet === 'signout'} title="Sign out?" onClose={close}>
        <Txt color="muted">You will go offline and stop receiving new assignments. Existing orders remain assigned.</Txt>
        <View style={styles.buttons}>
          <Btn label="Cancel" variant="secondary" disabled={busy} onPress={close} style={{ flex: 1 }} />
          <Btn label="Sign out" variant="danger" busy={busy} busyLabel="Signing out…" onPress={() => void signOut()} style={{ flex: 1 }} />
        </View>
      </Sheet>

      <Sheet visible={sheet === 'help'} title="AVDAN support" onClose={close}>
        <Txt color="muted">For account, delivery or payment issues, contact the AVDAN team.</Txt>
        <Btn label={CONTACT_EMAILS.business} icon="mail" variant="secondary" onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAILS.business}`)} />
        <Btn label="Close" onPress={close} />
      </Sheet>

      <DeleteAccountSheet visible={sheet === 'delete'} onClose={close} />
    </ScrollView>
  )
}

/** Deletion needs the password or an emailed code; the server refuses while orders or money are outstanding. */
function DeleteAccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const clearUser = useAuthStore((s) => s.clearUser)
  const [proof, setProof] = useState<DeleteProof | null>(null)
  const [error, setError] = useState<string | null>(null)

  const remove = useMutation({
    mutationFn: (p: DeleteProof) => authService.deleteAccount(p),
    networkMode: 'always',
    onSuccess: async () => {
      toast.success('Account deleted', 'Your account has been removed.')
      await stopLocationUpdates()
      await secureStorage.clear()
      clearUser()
      queryClient.clear()
      router.replace('/login')
    },
    onError: (e: Error) => setError(e.message),
  })

  const close = () => {
    if (remove.isPending) return
    setProof(null)
    setError(null)
    onClose()
  }

  return (
    <Sheet visible={visible} title="Delete my account" onClose={close} keyboardAware>
      <Txt color="muted">
        This removes your name, email and phone and signs you out for good. It can’t be undone. Order and payment records are kept as the law requires, without your personal details.
      </Txt>
      {error ? <Notice tone="danger" icon="alert">{error}</Notice> : null}
      <Notice tone="warn" icon="info">Complete any active deliveries and resolve outstanding payouts first. Contact support for help.</Notice>
      <DeleteProofField onChange={setProof} onEdit={() => setError(null)} />
      <View style={styles.buttons}>
        <Btn label="Cancel" variant="secondary" onPress={close} style={{ flex: 1 }} />
        <Btn label="Delete account" variant="danger" busy={remove.isPending} busyLabel="Deleting…" disabled={!proof} onPress={() => proof && remove.mutate(proof)} style={{ flex: 1 }} />
      </View>
    </Sheet>
  )
}

function Fact({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const { t } = useDesign()
  return (
    <View style={[styles.fact, !last && { borderBottomWidth: 1, borderBottomColor: t.line }]}>
      <Txt variant="small" color="muted">{label}</Txt>
      <Txt bold numberOfLines={1} style={{ flex: 1, textAlign: 'right', fontSize: 13 }}>{value}</Txt>
    </View>
  )
}

function Row({ icon, label, value, onPress, last }: { icon: IconName; label: string; value?: string; onPress: () => void; last?: boolean }) {
  const { t } = useDesign()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}, ${value}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.row, !last && { borderBottomWidth: 1, borderBottomColor: t.line }, pressed && { opacity: 0.6 }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: t.soft }]}>
        <Icon name={icon} size={18} color={t.muted} />
      </View>
      <Txt bold style={{ flex: 1, fontSize: 14.5 }}>{label}</Txt>
      {value ? <Txt variant="small" color="muted" numberOfLines={1} style={{ maxWidth: 130 }}>{value}</Txt> : null}
      <Icon name="right" size={16} color={t.muted} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 12, paddingBottom: 28 },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 66, height: 66, borderRadius: 33, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, marginTop: 6 },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 50 },
  list: { paddingVertical: 2, paddingHorizontal: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 58 },
  rowIcon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  buttons: { flexDirection: 'row', gap: 10 },
})
