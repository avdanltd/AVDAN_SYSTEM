import { useState } from 'react'
import { Image, Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import Constants from 'expo-constants'
import {
  BlockTitle,
  Box,
  Btn,
  Icon,
  LinkBtn,
  MenuRow,
  Money,
  Notice,
  Pill,
  SquareBtn,
  Txt,
  formatKobo,
  openLegal,
  useDesign,
  useSession,
  useTheme,
  useUnreadNotifications,
} from '@avdan/mobile'
import { SignOutSheet } from '@/modules/account/components/sign-out-sheet'
import { CONTACT_EMAILS } from '@avdan/types'

import { accountStatusLabel } from '@/constants/status'
import { useAttention, useMyBusiness, useVendorAnalytics, useVendorProfile } from '../hooks/use-vendor'
import { usePayoutNudgeDismissal } from '../hooks/use-payout-nudge-dismissal'
import { EDGE, ErrorBlock, LoadingBlocks } from './profile-kit'

/**
 * The profile hub: store identity, escrow summary, then every account, money and support entry
 * point. Sign out (a bottom sheet) and delete account (its own screen, password-confirmed) are
 * deliberately separate confirmations.
 */
export function Profile() {
  const { user } = useSession()
  const { t } = useDesign()
  const { preference } = useTheme()
  const router = useRouter()
  const vendorQ = useVendorProfile()
  const { data: vendor } = vendorQ
  const { data: attention } = useAttention()
  const { data: myBusiness } = useMyBusiness()
  const { data: analytics } = useVendorAnalytics()
  const { data: unread } = useUnreadNotifications()
  const nudge = usePayoutNudgeDismissal()
  const [signingOut, setSigningOut] = useState(false)

  const go = (href: string) => router.push(href as Href)
  const themeLabel = preference === 'system' ? 'System' : preference === 'dark' ? 'Dark' : 'Light'
  const version = Constants.expoConfig?.version
  const statusTone = vendor?.status === 'active' ? 'ok' : vendor?.status === 'suspended' ? 'danger' : 'warn'
  const branchValue = myBusiness?.business
    ? myBusiness.business.name
    : myBusiness?.request?.status === 'pending'
      ? 'Waiting'
      : undefined
  const showPayoutNotice = !!vendor && !vendor.has_payout_account && nudge.hydrated && !nudge.isSnoozed

  return (
    <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
      {vendorQ.isLoading ? (
        <LoadingBlocks rows={[150, 140, 120]} />
      ) : vendorQ.isError && !vendor ? (
        <ErrorBlock title="Couldn’t load your store" onRetry={() => void vendorQ.refetch()} />
      ) : (
        <>
          <Box style={{ gap: 14 }}>
            <View style={styles.identity}>
              {vendor?.logo_url ? (
                <Image
                  source={{ uri: vendor.logo_url }}
                  accessibilityLabel="Store logo"
                  style={[styles.logo, { borderColor: t.line }]}
                />
              ) : (
                <View style={[styles.logo, styles.logoEmpty, { backgroundColor: t.faint, borderColor: t.line }]}>
                  <Icon name="store" size={30} color={t.blue} />
                </View>
              )}
              <View style={{ flex: 1, gap: 6 }}>
                <Txt variant="title" numberOfLines={2} style={{ fontSize: 19, lineHeight: 23 }}>
                  {vendor?.name ?? 'Your store'}
                </Txt>
                <View style={styles.pills}>
                  {vendor?.status ? <Pill label={accountStatusLabel(vendor.status)} tone={statusTone} /> : null}
                  {vendor?.rating ? <Pill label={`${vendor.rating.toFixed(1)} ★`} tone="info" /> : null}
                </View>
                <Txt variant="small" color="muted">
                  {vendor?.is_open ? 'Open for orders' : 'Closed, not taking orders'}
                </Txt>
              </View>
            </View>
            <View style={{ height: 1, backgroundColor: t.line }} />
            <Btn variant="secondary" label="Edit storefront" onPress={() => go('/profile/storefront')} />
          </Box>

          <Box style={{ gap: 12 }}>
            <View style={styles.escrowTop}>
              <View style={{ flex: 1 }}>
                <Txt variant="small" color="muted">In escrow</Txt>
                <Money label={analytics ? formatKobo(analytics.pending_release_kobo) : '—'} size={30} />
              </View>
              <View style={[styles.walletChip, { backgroundColor: t.faint }]}>
                <Icon name="card" size={21} color={t.blue} />
              </View>
            </View>
            <View style={styles.revenueRow}>
              <Txt variant="small" color="muted">Revenue</Txt>
              <Money label={analytics ? formatKobo(analytics.total_revenue_kobo) : '—'} size={15} />
            </View>
            {analytics ? (
              <Txt variant="small" color="muted">
                {/* The API returns a fraction (0.1), not a percentage. */}
                AVDAN commission: {(analytics.commission_rate * 100).toFixed(1).replace(/\.0$/, '')}% · {analytics.completed_orders} completed
              </Txt>
            ) : null}
            <Btn variant="secondary" label="Earnings & withdrawals" iconRight="right" onPress={() => go('/profile/wallet')} />
          </Box>

          {showPayoutNotice ? (
            <View style={{ gap: 4 }}>
              <Notice tone="warn" icon="info">
                Add your payout account. Connect a verified bank account to withdraw available earnings.
              </Notice>
              <View style={styles.noticeActions}>
                <LinkBtn label="Set up now" onPress={() => go('/profile/payout')} />
                <LinkBtn label="Remind me tomorrow" tone="red" onPress={nudge.dismiss} />
              </View>
            </View>
          ) : null}
        </>
      )}

      <View style={{ gap: 4 }}>
        <BlockTitle title="Account" />
        <Box style={{ gap: 12 }}>
          <View style={styles.accountRow}>
            <View style={[styles.accountIcon, { backgroundColor: t.faint }]}>
              <Icon name="user" size={19} color={t.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt bold numberOfLines={1}>{user?.name ?? 'Your account'}</Txt>
              <Txt variant="small" color="muted" numberOfLines={1}>{user?.email ?? ''}</Txt>
            </View>
            <SquareBtn icon="edit" label="Edit your profile" onPress={() => go('/profile/edit')} />
          </View>
          <View style={{ height: 1, backgroundColor: t.line }} />
          <View style={styles.accountRow}>
            <View style={[styles.accountIcon, { backgroundColor: t.faint }]}>
              <Icon name="phone" size={19} color={t.blue} />
            </View>
            <Txt color={user?.phone ? 'ink' : 'muted'} style={{ flex: 1 }}>{user?.phone ?? 'Phone not set'}</Txt>
          </View>
        </Box>
      </View>

      <View>
        <MenuRow
          icon="mail"
          label="Messages from AVDAN"
          onPress={() => go('/profile/messages')}
          trailing={attention?.messages ? <Pill label={`${attention.messages} new`} tone="info" /> : undefined}
        />
        <MenuRow icon="mail" label="Chat with support" onPress={() => go('/profile/support-chat')} />
        <MenuRow
          icon="store"
          label="Branches"
          onPress={() => go('/profile/branches')}
          trailing={branchValue ? <Txt variant="small" color="muted" numberOfLines={1} style={{ maxWidth: 130 }}>{branchValue}</Txt> : undefined}
        />
        <MenuRow icon="user" label="Edit your profile" onPress={() => go('/profile/edit')} />
        <MenuRow icon="lock" label="Change password" onPress={() => go('/profile/password')} />
        <MenuRow icon="card" label="Earnings & withdrawals" onPress={() => go('/profile/wallet')} />
        <MenuRow
          icon="verified"
          label="Payout account"
          onPress={() => go('/profile/payout')}
          trailing={<Txt variant="small" color={vendor?.has_payout_account ? 'green' : 'warn'}>{vendor?.has_payout_account ? 'Linked' : 'Not set'}</Txt>}
        />
        <MenuRow
          icon="bell"
          label="Notifications"
          onPress={() => go('/profile/notifications')}
          trailing={unread ? <Txt bold variant="small" color="blue">{unread} new</Txt> : undefined}
        />
        <MenuRow icon="moon" label="Appearance" onPress={() => go('/profile/appearance')} trailing={<Txt variant="small" color="muted">{themeLabel}</Txt>} />
        <MenuRow icon="help" label="Contact support" onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAILS.business}`)} />
        <MenuRow icon="book" label="Terms of service" onPress={() => openLegal('terms')} />
        <MenuRow icon="shield" label="Privacy policy" onPress={() => openLegal('privacy')} />
        <MenuRow icon="trash" label="Delete account" tone="danger" onPress={() => go('/profile/delete')} />
        <MenuRow icon="logout" label="Sign out" tone="danger" onPress={() => setSigningOut(true)} />
      </View>

      <View style={styles.footer}>
        <Txt variant="caption" color="muted">AVDAN Vendor{version ? ` · v${version}` : ''}</Txt>
        <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>
          Payments are held in escrow until delivery is confirmed.
        </Txt>
      </View>

      <SignOutSheet visible={signingOut} onClose={() => setSigningOut(false)} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 14, paddingBottom: 30, gap: 18 },
  identity: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  logo: { width: 78, height: 78, borderRadius: 16, borderWidth: 1 },
  logoEmpty: { alignItems: 'center', justifyContent: 'center' },
  pills: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  escrowTop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  walletChip: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  revenueRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  noticeActions: { flexDirection: 'row', gap: 16, paddingLeft: 4 },
  accountRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  accountIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  footer: { alignItems: 'center', gap: 4, paddingTop: 6 },
})
