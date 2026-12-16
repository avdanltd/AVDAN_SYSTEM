import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { useRouter, usePathname } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  AvdanStackedLogo,
  Blink,
  Btn,
  Icon,
  NetworkBanner,
  Sheet,
  StatusBanner,
  Txt,
  initials,
  useDesign,
  useSession,
  useUnreadNotifications,
} from '@avdan/mobile'

import { useAccountGate } from '@/modules/account/hooks/use-account-gate'
import { useStoreToggle } from '@/modules/account/hooks/use-store-toggle'
import { DailyCheckStrip } from '@/modules/vendor/components/daily-check'
import { NewOrderAlert } from '@/modules/vendor/components/new-order-alert'
import { PayoutNudge } from '@/modules/vendor/components/payout-nudge'
import { RejectedProductAlert } from '@/modules/vendor/components/rejected-product-alert'

export const HEADER_HEIGHT = 62

/** The stacked logo is one image; this only scales the shared component into the 62pt bar. */
function HeaderLogo() {
  const scale = 36 / 51
  return (
    <View style={{ width: 36, height: 38 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ position: 'absolute', left: (36 - 51) / 2, top: (38 - 54.4) / 2, transform: [{ scale }] }}>
        <AvdanStackedLogo placement="keyboard" decorative />
      </View>
    </View>
  )
}

interface Props {
  title: string
  subtitle?: string
  /**
   * The alert stack under the bar: offline / stale data, suspended banner, store closed, daily
   * check strip, new orders, rejected products, payout reminder. On by default so every main
   * screen carries it; pass `false` for a screen that renders its own.
   */
  alerts?: boolean
}

/**
 * The 62pt app bar: logo, screen title, Open/Closed store pill, bell with unread count, avatar.
 * Closing the store asks first; reopening is direct; the pill always shows what the server last
 * confirmed. A store that is not active shows its account state instead (it cannot trade).
 */
export function VendorHeader({ title, subtitle, alerts = true }: Props) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const { user } = useSession()
  const { vendor, status } = useAccountGate()
  const { data: unread } = useUnreadNotifications()
  const toggle = useStoreToggle()
  const [confirmClose, setConfirmClose] = useState(false)

  const active = status === 'active'
  const isOpen = vendor?.is_open ?? true
  const target = toggle.variables
  const unreadCount = unread ?? 0

  const pill = (() => {
    if (!vendor) return null
    if (!active) {
      const label = status === 'pending' ? 'Under review' : status === 'rejected' ? 'Not approved' : status === 'suspended' ? 'Suspended' : 'Unavailable'
      return { label, fg: t.warn, bg: t.warnbg, interactive: false, a11y: `Store status: ${label}` }
    }
    return {
      label: toggle.isPending ? (target ? 'Opening…' : 'Closing…') : isOpen ? 'Open' : 'Closed',
      fg: isOpen ? t.green : t.red,
      bg: isOpen ? t.greenbg : t.redbg,
      interactive: true,
      a11y: toggle.isPending
        ? 'Updating store status'
        : isOpen
          ? 'Store is open. Double tap to close it.'
          : 'Store is closed. Double tap to open it.',
    }
  })()

  const onPill = () => {
    if (!pill?.interactive || toggle.isPending) return
    if (isOpen) setConfirmClose(true)
    else toggle.mutate(true)
  }

  return (
    <>
      <View style={[styles.bar, { paddingTop: insets.top, backgroundColor: t.bg, borderBottomColor: t.line }]}>
        <View style={styles.row}>
          <HeaderLogo />
          <View style={styles.titleWrap}>
            <Txt variant="section" accessibilityRole="header" numberOfLines={1} style={{ fontSize: 22, lineHeight: 26 }}>
              {title}
            </Txt>
            {subtitle ? (
              <Txt variant="caption" color="muted" numberOfLines={1}>{subtitle}</Txt>
            ) : null}
          </View>

          {pill ? (
            <Pressable
              onPress={onPill}
              disabled={!pill.interactive}
              accessibilityRole={pill.interactive ? 'switch' : 'text'}
              accessibilityState={pill.interactive ? { checked: isOpen, busy: toggle.isPending } : undefined}
              accessibilityLabel={pill.a11y}
              style={[styles.pill, { backgroundColor: pill.bg }]}
            >
              {toggle.isPending ? (
                <ActivityIndicator size="small" color={pill.fg} />
              ) : (
                <Blink active={active}>
                  <View style={[styles.dot, { backgroundColor: pill.fg }]} />
                </Blink>
              )}
              <Txt bold style={{ color: pill.fg, fontSize: 13 }}>{pill.label}</Txt>
            </Pressable>
          ) : null}

          <Pressable
            onPress={() => router.push('/profile/notifications')}
            accessibilityRole="button"
            accessibilityLabel={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
            style={styles.bell}
          >
            <Icon name="bell" size={23} color={t.ink} />
            {unreadCount > 0 ? (
              <View style={[styles.badge, { backgroundColor: t.gold, borderColor: t.bg }]}>
                <Txt bold style={{ color: '#101b33', fontSize: 10, lineHeight: 13 }}>{unreadCount > 99 ? '99+' : String(unreadCount)}</Txt>
              </View>
            ) : null}
          </Pressable>

          <Pressable
            onPress={() => router.push('/profile')}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
            style={[styles.avatar, { backgroundColor: t.faint }]}
          >
            <Txt bold style={{ color: t.blue, fontSize: 13 }}>{initials(user?.name, 'V')}</Txt>
          </Pressable>
        </View>
      </View>

      {alerts ? <AlertStack toggle={toggle} /> : null}

      <Sheet visible={confirmClose} title="Close your store?" onClose={() => setConfirmClose(false)}>
        <Txt color="muted">Customers can still browse your products, but cannot place new orders. Existing orders still need your attention.</Txt>
        <View style={{ gap: 8 }}>
          <Btn
            label="Close store"
            variant="danger"
            onPress={() => {
              setConfirmClose(false)
              toggle.mutate(false)
            }}
          />
          <Btn label="Keep store open" variant="secondary" onPress={() => setConfirmClose(false)} />
        </View>
      </Sheet>
    </>
  )
}

/** Everything that sits between the bar and the screen's own content. */
function AlertStack({ toggle }: { toggle: ReturnType<typeof useStoreToggle> }) {
  const router = useRouter()
  const pathname = usePathname()
  const queryClient = useQueryClient()
  const { vendor, status, isError, dataUpdatedAt } = useAccountGate()
  const home = pathname === '/' || pathname === ''

  const active = status === 'active'

  return (
    <>
      {active ? <DailyCheckStrip /> : null}
      <NetworkBanner inset lastSuccessAt={dataUpdatedAt || null} failed={isError} onRetry={() => void queryClient.refetchQueries({ type: 'active' })} />
      {status === 'suspended' ? (
        <StatusBanner
          inset
          tone="danger"
          title="Store suspended"
          text="Your store is hidden from customers. You can view your records, but changes are paused. Contact AVDAN for help."
          action="Open messages"
          onAction={() => router.push('/profile/messages')}
        />
      ) : null}
      {toggle.isError ? (
        <StatusBanner
          inset
          tone="danger"
          title="Could not update store status"
          text="Your previous status is unchanged."
          action="Try again"
          onAction={() => toggle.mutate(toggle.variables ?? true)}
        />
      ) : null}
      {active && home && vendor && !vendor.is_open && !toggle.isPending ? (
        <StatusBanner
          inset
          tone="warn"
          title="Your store is closed"
          text="Customers can browse, but cannot place new orders."
          action="Open store"
          onAction={() => toggle.mutate(true)}
        />
      ) : null}
      {active ? <NewOrderAlert compact={!home} inset /> : null}
      {active ? <RejectedProductAlert compact={!home} inset /> : null}
      {active && home ? <PayoutNudge inset /> : null}
    </>
  )
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1 },
  row: { minHeight: HEADER_HEIGHT - 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 10, gap: 8 },
  titleWrap: { flex: 1, minWidth: 0, paddingLeft: 3 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, minHeight: 44, borderRadius: 22, paddingHorizontal: 15 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  bell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: 3, right: 1, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  avatar: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
})
