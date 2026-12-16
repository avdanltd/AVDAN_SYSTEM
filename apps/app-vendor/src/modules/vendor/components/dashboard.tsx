import { useMemo, useState } from 'react'
import { Image, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import {
  Box,
  Btn,
  EmptyBlock,
  Icon,
  Money,
  Notice,
  ShimmerBlock,
  Txt,
  formatKobo,
  useDesign,
  useSession,
  type IconName,
} from '@avdan/mobile'

import { useAvailableBalance } from '../hooks/use-home'
import { useIsOnline, useQueueCounts, useRecentOrders } from '../hooks/use-orders'
import { useAttention, useVendorAnalytics, useVendorProfile } from '../hooks/use-vendor'
import { LOW_STOCK, stockState } from '../lib/inventory'
import { formatClock } from '../lib/orders'
import { BranchPrompt } from './branch-prompt'
import { DailyCheckCard } from './daily-check'
import { NewOrderAlert } from './new-order-alert'
import { PayoutNudge } from './payout-nudge'
import { OrderHistogram } from './order-histogram'
import { OrderRow } from './order-row'

/** 10 -> "10.0%" (the design shows one decimal). */
function formatPercent(n: number): string {
  return `${n.toFixed(1)}%`
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function Tile({ icon, tone, value, label, onPress }: { icon: IconName; tone: 'info' | 'ok' | 'warn'; value: number | string; label: string; onPress: () => void }) {
  const { t } = useDesign()
  const c = tone === 'ok' ? { bg: t.greenbg, fg: t.green } : tone === 'warn' ? { bg: t.warnbg, fg: t.warn } : { bg: t.faint, fg: t.blue }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${value} ${label}`}
      style={({ pressed }) => [styles.tile, { borderColor: t.line, backgroundColor: t.bg, opacity: pressed ? 0.75 : 1 }]}
    >
      <View style={styles.tileTop}>
        <View style={[styles.tileIcon, { backgroundColor: c.bg }]}><Icon name={icon} size={20} color={c.fg} /></View>
        <Icon name="right" size={17} color={t.ink} />
      </View>
      <Txt variant="section" style={{ fontSize: 26, lineHeight: 30 }}>{value}</Txt>
      <Txt variant="small" color="muted">{label}</Txt>
    </Pressable>
  )
}

function ActionRow({ icon, label, n, onPress, tone }: { icon: IconName; label: string; n: number; onPress: () => void; tone: 'red' | 'warn' | 'green' }) {
  const { t } = useDesign()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${n}`}
      style={({ pressed }) => [styles.action, { borderColor: t.line, opacity: pressed ? 0.7 : 1 }]}
    >
      <Icon name={icon} size={21} color={t[tone]} />
      <Txt bold style={{ flex: 1, fontSize: 14.5 }}>{label}</Txt>
      <Txt bold style={{ fontSize: 16 }}>{n}</Txt>
      <Icon name="right" size={16} color={t.muted} />
    </Pressable>
  )
}

export function Dashboard() {
  const router = useRouter()
  const qc = useQueryClient()
  const { t } = useDesign()
  const { user } = useSession()
  const online = useIsOnline()
  const go = (href: string) => router.push(href as Href)

  const profile = useVendorProfile()
  const analytics = useVendorAnalytics()
  const balance = useAvailableBalance()
  const attention = useAttention()
  const { counts } = useQueueCounts()
  const recent = useRecentOrders()
  const [refreshing, setRefreshing] = useState(false)

  const products = useMemo(() => profile.data?.products ?? [], [profile.data])
  const lowCount = useMemo(() => products.filter((p) => stockState(p) === 'low').length, [products])
  const ordersToAccept = attention.data?.orders ?? counts.new ?? 0
  const productsToRevise = attention.data?.products ?? 0
  const readyCount = counts.ready ?? 0
  const inProgress = (counts.preparing ?? 0) + (counts.ready ?? 0) + (counts['in-transit'] ?? 0)

  const refresh = async () => {
    setRefreshing(true)
    await Promise.all(
      ['vendor-orders', 'attention', 'vendor-analytics', 'vendor-profile', 'vendor-wallet', 'vendor-order-stats', 'my-business'].map((k) =>
        qc.refetchQueries({ queryKey: [k] }),
      ),
    ).catch(() => undefined)
    setRefreshing(false)
  }

  const failed = analytics.isError || recent.isError || profile.isError
  const stamp = Math.min(...[profile.dataUpdatedAt, analytics.dataUpdatedAt, recent.dataUpdatedAt].filter((n) => n > 0))
  const first = (user?.name ?? '').trim().split(/\s+/)[0]
  const allClear = ordersToAccept + productsToRevise + lowCount + readyCount === 0
  const needsLoaded = !attention.isLoading && !profile.isLoading
  const noOrdersYet = analytics.data?.total_orders === 0

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void refresh()} tintColor={t.primary} />}
    >
      <View style={styles.greet}>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold color="muted" style={{ fontSize: 14 }}>{greeting()}{first ? `, ${first}` : ''}</Txt>
          <Txt variant="largeTitle" accessibilityRole="header" numberOfLines={2}>{profile.data?.name ?? 'Your store'}</Txt>
        </View>
        {profile.data?.logo_url ? (
          <Image resizeMethod="resize" source={{ uri: profile.data.logo_url }} style={[styles.logo, { backgroundColor: t.soft }]} accessibilityLabel="Store logo" />
        ) : (
          <View style={[styles.logo, styles.logoEmpty, { backgroundColor: t.faint }]}><Icon name="store" size={24} color={t.blue} /></View>
        )}
      </View>

      {/* Offline is announced once, by the header's NetworkBanner. */}
      {!online ? null : failed ? (
        <Notice tone="danger" icon="info">
          Some numbers couldn’t load. Pull down to refresh{Number.isFinite(stamp) ? `, or use what was saved at ${formatClock(stamp)}` : ''}.
        </Notice>
      ) : null}

      {/* Hidden when no paid order is waiting; the speaker toggles the chime. */}
      <NewOrderAlert />

      <View style={[styles.balance, { backgroundColor: t.primary }]} accessible={false}>
        <View style={styles.balanceTop}>
          <Txt bold style={{ color: '#ffffffd9', fontSize: 13 }}>Available to withdraw</Txt>
          <Icon name="card" size={20} color="#ffffff" />
        </View>
        {balance.isLoading ? (
          <ShimmerBlock height={36} width={150} />
        ) : (
          <Money label={balance.data != null ? formatKobo(balance.data) : '—'} size={34} color="white" />
        )}
        <View style={styles.balanceMid}>
          <Txt variant="small" style={{ color: '#ffffffd9', flex: 1 }}>
            In escrow {analytics.data ? formatKobo(analytics.data.pending_release_kobo) : '—'}
          </Txt>
          <Pressable onPress={() => go('/profile/wallet')} accessibilityRole="button" accessibilityLabel="Open earnings" style={styles.earnBtn}>
            {/* The button is white in both themes, so its label cannot follow the theme's blue (pale in dark). */}
            <Txt bold style={{ color: '#0d3fa8', fontSize: 14 }}>Earnings</Txt>
            <Icon name="right" size={16} color="#0d3fa8" />
          </Pressable>
        </View>
        <View style={styles.balanceFoot}>
          <Txt variant="small" style={{ color: '#ffffffd9' }}>Total revenue</Txt>
          <Money label={analytics.data ? formatKobo(analytics.data.total_revenue_kobo) : '—'} size={15} color="white" />
        </View>
      </View>

      <View style={styles.grid}>
        <Tile icon="box" tone="info" value={inProgress} label="Orders in progress" onPress={() => go('/orders?tab=preparing')} />
        <Tile icon="truck" tone="ok" value={readyCount} label="Ready for pickup" onPress={() => go('/orders?tab=ready')} />
        <Tile icon="store" tone="info" value={products.length} label="Products" onPress={() => go('/catalog')} />
        <Tile icon="flag" tone="warn" value={lowCount} label="Stock needs attention" onPress={() => go('/catalog/inventory?filter=low')} />
      </View>

      <PayoutNudge />

      <BranchPrompt />

      <View style={{ gap: 10 }}>
        <Txt variant="section" accessibilityRole="header" style={styles.h2}>Store performance</Txt>
        <Box style={{ gap: 12 }}>
          <View style={styles.rateRow}>
            <Txt variant="small" color="muted" style={{ flex: 1 }}>Commission rate</Txt>
            <Txt bold style={{ fontSize: 16 }}>{analytics.data ? formatPercent(analytics.data.commission_rate * 100) : '—'}</Txt>
          </View>
          <View style={{ height: 1, backgroundColor: t.line }} />
          <View style={styles.rateRow}>
            <Txt variant="small" color="muted" style={{ flex: 1 }}>Order rejection rate</Txt>
            <Txt bold style={{ fontSize: 16 }}>{analytics.data ? formatPercent(analytics.data.rejection_rate_pct) : '—'}</Txt>
          </View>
          <Txt variant="small" color="muted">Rates are provided by AVDAN.</Txt>
        </Box>
      </View>

      <DailyCheckCard />

      <View style={{ gap: 10 }}>
        <Txt variant="section" accessibilityRole="header" style={styles.h2}>Needs your action</Txt>
        {!needsLoaded ? (
          <ShimmerBlock height={150} radius={17} />
        ) : allClear ? (
          <Notice tone="ok" icon="check">All clear. New tasks will appear here.</Notice>
        ) : (
          <View style={{ gap: 8 }}>
            <ActionRow icon="bell" tone="red" label="Orders to accept" n={ordersToAccept} onPress={() => go('/orders?tab=new')} />
            <ActionRow icon="edit" tone="warn" label="Products to revise" n={productsToRevise} onPress={() => go('/catalog')} />
            <ActionRow icon="flag" tone="warn" label={`Running low (${LOW_STOCK} or fewer left)`} n={lowCount} onPress={() => go('/catalog/inventory?filter=low')} />
            <ActionRow icon="truck" tone="green" label="Ready for pickup" n={readyCount} onPress={() => go('/orders?tab=ready')} />
          </View>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <Txt variant="section" accessibilityRole="header" style={styles.h2}>Your orders</Txt>
        <OrderHistogram />
      </View>

      <View style={{ gap: 10 }}>
        <View style={styles.sectionHead}>
          <Txt variant="section" accessibilityRole="header" style={[styles.h2, { flex: 1 }]}>Recent orders</Txt>
          <Btn label="View all" small variant="secondary" onPress={() => go('/orders')} />
        </View>
        {recent.isLoading ? (
          <ShimmerBlock height={150} radius={17} />
        ) : recent.isError && !recent.data ? (
          <Box>
            <EmptyBlock tone="danger" icon="info" title="Couldn’t load recent orders" text="Something went wrong. Please try again." action="Try again" onAction={() => void recent.refetch()} />
          </Box>
        ) : (recent.data?.items.length ?? 0) === 0 ? (
          <Box>
            <EmptyBlock icon="box" title={noOrdersYet ? 'No orders yet' : 'All caught up'} text="New orders appear here the moment a customer pays." />
          </Box>
        ) : (
          <View style={{ gap: 12 }}>
            {recent.data?.items.slice(0, 5).map((o) => (
              <OrderRow key={o.id} order={o} onPress={() => router.push(`/orders/${o.id}`)} />
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: 18, gap: 18, paddingBottom: 36 },
  greet: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 52, height: 52, borderRadius: 14 },
  logoEmpty: { alignItems: 'center', justifyContent: 'center' },
  alert: { flexDirection: 'row', gap: 12, padding: 15, borderRadius: 17, alignItems: 'flex-start' },
  balance: { borderRadius: 20, padding: 16, gap: 10 },
  balanceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  balanceMid: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  earnBtn: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#ffffff', borderRadius: 14, paddingHorizontal: 16 },
  balanceFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: '#ffffff40', paddingTop: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { width: '47.8%', flexGrow: 1, borderWidth: 1, borderRadius: 17, padding: 13, gap: 3 },
  tileTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  tileIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  h2: { fontSize: 20, lineHeight: 25 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rateRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  action: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13 },
})
