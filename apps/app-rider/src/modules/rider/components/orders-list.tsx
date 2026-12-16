import { useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { EmptyBlock, NetworkBanner, ShimmerBlock, SquareBtn, Txt, useDesign, useNetworkStatus } from '@avdan/mobile'

import { useRiderOrderHistory, useRiderOrders } from '../hooks/use-rider-orders'
import { OrderCard } from './order-card'

type Tab = 'active' | 'history'
/** The history request's page size (see `riderService.getOrderHistory`). */
const HISTORY_LIMIT = 50

const TABS: Record<Tab, { label: string; caption: string; emptyTitle: string; emptyText: string }> = {
  active: {
    label: 'Active',
    caption: 'Assigned to you',
    emptyTitle: 'No active orders',
    emptyText: 'Assigned deliveries will appear here. Go online from Home to receive them.',
  },
  history: {
    label: 'History',
    caption: 'Completed & failed deliveries',
    emptyTitle: 'No delivery history',
    emptyText: 'Your completed or failed deliveries will appear here.',
  },
}

function OrdersPane({ tab, query }: { tab: Tab; query: ReturnType<typeof useRiderOrders> }) {
  const router = useRouter()
  const { t, touch } = useDesign()
  const online = useNetworkStatus()
  const { data, isError, isRefetching, refetch } = query
  const copy = TABS[tab]
  const refresh = () => void refetch()

  if (!data) {
    // Offline with nothing cached, the query is paused rather than failed.
    if (isError || !online) {
      return (
        <View style={styles.pad}>
          <EmptyBlock
            tone="danger"
            icon={online ? 'alert' : 'offline'}
            title={online ? 'Could not load your orders' : 'You’re offline'}
            text="Check your connection and try again."
            action="Try again"
            onAction={refresh}
          />
        </View>
      )
    }
    return (
      <View style={styles.pad} accessibilityRole="progressbar" accessibilityLabel="Loading orders">
        <ShimmerBlock height={16} width="48%" />
        {[0, 1, 2].map((i) => <ShimmerBlock key={i} height={150} radius={17} />)}
      </View>
    )
  }

  return (
    <FlatList
      data={data}
      keyExtractor={(o) => o.id}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refresh} tintColor={t.primary} />}
      ListHeaderComponent={
        <View style={[styles.caption, { minHeight: touch }]}>
          <Txt variant="small" color="muted" style={{ flex: 1 }}>{copy.caption}</Txt>
          {isRefetching ? (
            <View style={{ width: touch, alignItems: 'center' }}><ActivityIndicator color={t.primary} /></View>
          ) : (
            <SquareBtn icon="refresh" label="Refresh orders" onPress={refresh} />
          )}
        </View>
      }
      renderItem={({ item }) => <OrderCard order={item} onPress={() => router.push(`/orders/${item.id}`)} />}
      ListEmptyComponent={<EmptyBlock icon="box" title={copy.emptyTitle} text={copy.emptyText} />}
      ListFooterComponent={
        tab === 'history' && data.length >= HISTORY_LIMIT ? (
          <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>Showing your latest {HISTORY_LIMIT} deliveries.</Txt>
        ) : undefined
      }
    />
  )
}

export function OrdersList() {
  const { t, touch } = useDesign()
  const [tab, setTab] = useState<Tab>('active')
  const active = useRiderOrders()
  const history = useRiderOrderHistory()
  const queries = { active, history }
  const current = queries[tab]

  return (
    <View style={[styles.screen, { backgroundColor: t.bg }]}>
      <NetworkBanner lastSuccessAt={current.dataUpdatedAt} failed={current.isError} onRetry={() => void current.refetch()} inset />

      <View style={[styles.segment, { backgroundColor: t.soft, borderColor: t.line }]} accessibilityRole="tablist">
        {(['active', 'history'] as const).map((key) => {
          const selected = tab === key
          const count = queries[key].data?.length
          const shown = count === undefined ? '' : ` (${key === 'history' && count >= HISTORY_LIMIT ? `${HISTORY_LIMIT}+` : count})`
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.segmentItem, { minHeight: touch }, selected && { backgroundColor: t.bg, borderColor: t.line }]}
            >
              <Txt bold style={{ fontSize: 14, color: selected ? t.blue : t.muted }}>{`${TABS[key].label}${shown}`}</Txt>
            </Pressable>
          )
        })}
      </View>

      {/* Both stay mounted so each tab keeps its scroll position. */}
      {(['active', 'history'] as const).map((key) => (
        <View key={key} style={[styles.screen, tab !== key && styles.hidden]}>
          <OrdersPane tab={key} query={queries[key]} />
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  hidden: { display: 'none' },
  segment: { flexDirection: 'row', gap: 4, padding: 4, borderWidth: 1, borderRadius: 14, marginHorizontal: 16, marginTop: 16, marginBottom: 8 },
  segmentItem: { flex: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 11, borderWidth: 1, borderColor: 'transparent' },
  caption: { flexDirection: 'row', alignItems: 'center' },
  list: { paddingHorizontal: 16, paddingBottom: 32, gap: 12 },
  pad: { paddingHorizontal: 16, paddingTop: 12, gap: 12 },
})
