import { useState } from 'react'
import { Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import Constants from 'expo-constants'
import {
  BigTitle,
  Btn,
  LinkBtn,
  MenuRow,
  Sheet,
  SquareBtn,
  Txt,
  initials,
  useDesign,
  useLogout,
  useSession,
  useTheme,
  useUnreadNotifications,
} from '@avdan/mobile'

import { SITE_URL } from '../lib/links'

const EDGE = 18

export function Profile() {
  const { user } = useSession()
  const { t } = useDesign()
  const { preference } = useTheme()
  const router = useRouter()
  const { mutate: logout, isPending } = useLogout()
  const { data: unread } = useUnreadNotifications()
  const [signingOut, setSigningOut] = useState(false)

  const themeLabel = preference === 'system' ? 'System' : preference === 'dark' ? 'Dark' : 'Light'
  const open = (path: string) => void Linking.openURL(`${SITE_URL}${path}`)
  const go = (href: string) => router.push(href as Href)
  const version = Constants.expoConfig?.version

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <BigTitle
          title="Profile"
          right={
            <SquareBtn
              icon="bell"
              label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              dot={!!unread}
              onPress={() => go('/profile/notifications')}
            />
          }
        />
        <View style={styles.inner}>
          <View style={[styles.tint, { backgroundColor: t.faint }]}>
            <View style={[styles.avatar, { backgroundColor: t.bg }]}>
              <Txt bold color="blue" style={{ fontSize: 17 }}>{initials(user?.name, 'A')}</Txt>
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="title" numberOfLines={1}>{user?.name ?? 'Your account'}</Txt>
              <Txt variant="small" color="muted" numberOfLines={1}>{user?.email ?? ''}</Txt>
              {user?.phone ? <Txt variant="caption" color="muted" numberOfLines={1}>{user.phone}</Txt> : null}
            </View>
            <SquareBtn icon="edit" label="Edit profile" onPress={() => go('/profile/edit')} />
          </View>

          <View style={styles.pair}>
            <Btn small variant="secondary" icon="heart" label="Wishlist" onPress={() => go('/wishlist')} style={{ flex: 1 }} />
            <Btn small variant="secondary" icon="store" label="Followed stores" onPress={() => go('/following')} style={{ flex: 1 }} />
          </View>

          <View>
            <MenuRow icon="box" label="My orders" onPress={() => router.navigate('/orders')} />
            <MenuRow icon="user" label="Edit profile" onPress={() => go('/profile/edit')} />
            <MenuRow icon="lock" label="Change password" onPress={() => go('/profile/password')} />
            <MenuRow icon="moon" label="Appearance" onPress={() => go('/profile/appearance')} trailing={<Txt variant="small" color="muted">{themeLabel}</Txt>} />
            <MenuRow
              icon="bell"
              label="Notifications"
              onPress={() => go('/profile/notifications')}
              trailing={unread ? <Txt bold variant="small" color="blue">{unread} new</Txt> : undefined}
            />
            <MenuRow icon="help" label="Help centre" onPress={() => go('/profile/help')} />
            <MenuRow icon="book" label="Terms of service" onPress={() => open('/terms')} />
            <MenuRow icon="shield" label="Privacy policy" onPress={() => open('/privacy')} />
            <MenuRow icon="trash" label="Delete account" tone="danger" onPress={() => go('/profile/delete')} />
            <MenuRow icon="logout" label="Sign out" tone="danger" onPress={() => setSigningOut(true)} />
          </View>

          <View style={styles.footer}>
            <Txt variant="caption" color="muted">AVDAN{version ? ` · v${version}` : ''}</Txt>
            <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>
              Your payments are held safely until delivery is confirmed.
            </Txt>
          </View>
        </View>
      </ScrollView>

      <Sheet visible={signingOut} title="Sign out?" onClose={() => setSigningOut(false)}>
        <Txt color="muted">Sign back in to access your profile, saved items and orders.</Txt>
        <Btn
          label="Sign out"
          variant="danger"
          busy={isPending}
          busyLabel="Signing out"
          onPress={() => {
            setSigningOut(false)
            logout()
          }}
        />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Stay signed in" size={15} onPress={() => setSigningOut(false)} />
        </View>
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingBottom: 30 },
  inner: { paddingHorizontal: EDGE, gap: 20 },
  tint: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  pair: { flexDirection: 'row', gap: 10 },
  footer: { alignItems: 'center', gap: 4, paddingTop: 6 },
})
