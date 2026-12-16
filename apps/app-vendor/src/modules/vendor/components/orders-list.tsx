import { useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { EmptyBlock, LinkBtn, Notice, ShimmerBlock, SquareBtn, Txt, useDesign } from '@avdan/mobile'

import { QUEUES, formatClock, queueByKey, type QueueKey } from '../lib/orders'
import { useIsOnline, useOrderQueue, useQueueCounts } from '../hooks/use-orders'
import { OrderRow } from './order-row'

function QueuePill({ label, count, alert, selected, onPress }: { label: string; count?: number; alert?: boolean; selected: boolean; onPress: () => void }) {
  const { t, touch } = useDesign()
  const hasCount = typeof count === 'number'
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityLabel={`${label}${hasCount ? `, ${count} ${count === 1 ? 'order' : 'orders'}` : ''}${alert ? ', needs your action' : ''}`}
      accessibilityState={{ selected }}
      style={[styles.pill, { minHeight: touch, borderColor: selected ? t.blue : t.line, backgroundColor: selected ? t.faint : t.bg }]}
    >
      {alert ? <View accessible={false} style={[styles.alertDot, { backgroundColor: t.red }]} /> : null}
      <Txt bold style={{ fontSize: 14, color: selected ? t.blue : t.ink }}>{label}</Txt>
      {hasCount ? (
        <View style={[styles.count, { backgroundColor: selected ? t.primary : t.soft }]}>
          <Txt bold style={{ fontSize: 12, lineHeight: 15, color: selected ? '#ffffff' : t.muted }}>{count > 99 ? '99+' : count}</Txt>
        </View>
      ) : null}
    </Pressable>
  )
}

/**
 * The five queues: New, Preparing, Ready, In transit, History. Each is one server-side request
 * per page (`?status=A,B&page=n`), loaded as the vendor scrolls, so no order is hidden past page 1.
 */
export function OrdersList() {
  const router = useRouter()
  const { t } = useDesign()
  const params = useLocalSearchParams<{ tab?: string }>()
  const [picked, setPicked] = useState<QueueKey | null>(null)
  // A link from Home (?tab=ready) wins over the last tab picked by hand.
  useEffect(() => setPicked(null), [params.tab])
  const active = queueByKey(picked ?? params.tab ?? 'new')

  const online = useIsOnline()
  const { counts, refetch: refetchCounts } = useQueueCounts()
  const queue = useOrderQueue(active.statuses)
  const refresh = () => {
    queue.refetch()
    refetchCounts()
  }

  const total = queue.total
  const header = (
    <View style={styles.head}>
      <View style={styles.titleRow}>
        <View style={{ flex: 1 }}>
          <Txt bold color="muted" style={{ fontSize: 13 }}>Order management</Txt>
          <Txt variant="largeTitle" accessibilityRole="header">Orders</Txt>
        </View>
        <SquareBtn icon="refresh" label="Refresh orders" onPress={refresh} />
      </View>

      <View style={styles.pills} accessibilityRole="tablist">
        {QUEUES.map((q) => (
          <QueuePill
            key={q.key}
            label={q.label}
            count={counts[q.key]}
            alert={q.key === 'new' && (counts.new ?? 0) > 0}
            selected={q.key === active.key}
            onPress={() => setPicked(q.key)}
          />
        ))}
      </View>

      {!online ? (
        <Notice tone="warn" icon="offline">
          You’re offline. Showing saved data{queue.dataUpdatedAt ? `, last updated ${formatClock(queue.dataUpdatedAt)}` : ''}. Order actions need a connection.
        </Notice>
      ) : queue.isStale ? (
        <Notice tone="warn" icon="info">
          Couldn’t refresh. Showing saved data from {formatClock(queue.dataUpdatedAt)}.
        </Notice>
      ) : null}

      {!queue.isLoading && !queue.isError ? (
        <View style={styles.meta}>
          <Txt variant="small" color="muted" accessibilityLiveRegion="polite">
            {total} {total === 1 ? 'order' : 'orders'} in {active.label.toLowerCase()}
          </Txt>
          <LinkBtn label="Refresh" onPress={refresh} />
        </View>
      ) : null}
    </View>
  )

  if (queue.isLoading) {
    return (
      <View style={[styles.screen, styles.pad]}>
        {header}
        <View accessibilityLabel="Loading orders" accessibilityRole="progressbar">
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.skeleton, { borderColor: t.line }]}>
              <ShimmerBlock height={18} width="35%" />
              <ShimmerBlock height={58} />
              <ShimmerBlock height={22} width="40%" />
            </View>
          ))}
        </View>
      </View>
    )
  }

  if (queue.isError && queue.items.length === 0) {
    return (
      <View style={[styles.screen, styles.pad]}>
        {header}
        <EmptyBlock
          tone="danger"
          icon={online ? 'info' : 'offline'}
          title={online ? 'Couldn’t load orders' : 'You’re offline'}
          text={online ? 'Something went wrong. Please try again.' : 'Reconnect to load your orders.'}
          action="Try again"
          onAction={refresh}
        />
      </View>
    )
  }

  return (
    <FlatList
      style={styles.screen}
      data={queue.items}
      keyExtractor={(o) => o.id}
      contentContainerStyle={styles.list}
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={queue.isRefetching} onRefresh={refresh} tintColor={t.primary} />}
      renderItem={({ item }) => <OrderRow order={item} onPress={() => router.push(`/orders/${item.id}`)} />}
      ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (queue.hasNextPage && !queue.isFetchingNextPage) queue.fetchNextPage()
      }}
      ListEmptyComponent={<EmptyBlock icon="box" title={active.emptyTitle} text={active.emptyText} />}
      ListFooterComponent={
        queue.isFetchingNextPage ? (
          <View style={styles.footer}><ActivityIndicator color={t.primary} /></View>
        ) : queue.hasNextPage ? (
          <View style={styles.footer}><LinkBtn label="Load more orders" onPress={queue.fetchNextPage} /></View>
        ) : undefined
      }
    />
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { gap: 14, paddingBottom: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 6 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 999, paddingHorizontal: 14 },
  alertDot: { width: 7, height: 7, borderRadius: 4 },
  count: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center' },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pad: { paddingHorizontal: 18 },
  list: { paddingHorizontal: 18, paddingBottom: 32 },
  skeleton: { borderWidth: 1, borderRadius: 17, padding: 13, gap: 12, marginBottom: 12 },
  footer: { paddingVertical: 16, alignItems: 'center' },
})
