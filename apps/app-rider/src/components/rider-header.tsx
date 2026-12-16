import { Image, Pressable, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, Txt, initials, useDesign, useSession, useUnreadNotifications } from '@avdan/mobile'

import { NewPickupAlert } from '@/modules/rider/components/new-pickup-alert'

const MARK = require('../../assets/brand/logo-badge.png')
const WORDMARK = require('../../assets/brand/logo-wordmark.png')
const WORDMARK_LIGHT = require('../../assets/brand/logo-wordmark-light.png')

/** The tab screens' bar: brand on Home, a title elsewhere; bell with unread count and avatar. */
export function RiderHeader({ title, subtitle, brand }: { title: string; subtitle?: string; brand?: boolean }) {
  const { user } = useSession()
  const { t, isDark } = useDesign()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { data: unread } = useUnreadNotifications()
  const count = unread ?? 0

  return (
    <>
      <View style={[styles.bar, { paddingTop: insets.top, borderBottomColor: t.line, backgroundColor: t.bg }]}>
        <View style={styles.row}>
          {brand ? (
            <View style={styles.brand} accessible accessibilityRole="header" accessibilityLabel="AVDAN Rider">
              <Image source={MARK} style={[styles.mark, isDark && styles.markDark]} />
              <Image source={isDark ? WORDMARK_LIGHT : WORDMARK} style={styles.wordmark} resizeMode="contain" />
              <View style={[styles.rule, { backgroundColor: t.line }]} />
              <Txt bold color="muted" maxFontSizeMultiplier={1.3} style={{ fontSize: 13 }}>Rider</Txt>
            </View>
          ) : (
            <View style={{ flex: 1, paddingLeft: 4 }}>
              <Txt variant="section" accessibilityRole="header" numberOfLines={1}>{title}</Txt>
              {subtitle ? <Txt variant="caption" color="muted" numberOfLines={1}>{subtitle}</Txt> : null}
            </View>
          )}
          <Pressable
            onPress={() => router.push('/profile/notifications' as Href)}
            accessibilityRole="button"
            accessibilityLabel={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
            style={styles.bell}
          >
            <Icon name="bell" size={22} color={t.ink} />
            {count > 0 ? (
              <View style={[styles.badge, { backgroundColor: t.primary, borderColor: t.bg }]}>
                <Txt bold color="white" maxFontSizeMultiplier={1.2} style={{ fontSize: 10, lineHeight: 13 }}>{count > 99 ? '99+' : String(count)}</Txt>
              </View>
            ) : null}
          </Pressable>
          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            style={[styles.avatar, { backgroundColor: t.faint, borderColor: t.line }]}
          >
            <Txt bold color="blue" maxFontSizeMultiplier={1.2} style={{ fontSize: 13 }}>{initials(user?.name)}</Txt>
          </Pressable>
        </View>
      </View>
      <NewPickupAlert />
    </>
  )
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1 },
  row: { minHeight: 60, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 16, paddingRight: 12 },
  brand: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 9 },
  mark: { width: 32, height: 32, borderRadius: 8 },
  markDark: { borderWidth: 2, borderColor: '#ffffff' },
  wordmark: { width: 84, height: 15 },
  rule: { width: 1, height: 18 },
  bell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 3, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  avatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
})
