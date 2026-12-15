import { useMemo, useState } from 'react'
import { FlatList, Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  BigTitle,
  Box,
  Divider,
  EmptyBlock,
  Icon,
  Money,
  ShimmerBlock,
  SquareBtn,
  StatusPill,
  Txt,
  formatKobo,
  orderRef,
  useDesign,
  useSession,
  useUnreadNotifications,
} from '@avdan/mobile'

import { statusLabel } from '@/constants/status'
import { useOrders } from '../hooks/use-shop'
import { orderTab, statusTone, type OrderTab } from '../lib/order-status-ui'
import type { CustomerOrder } from '../types'

const EDGE = 18

const TABS: { key: OrderTab; label: string }[] = [
  { key: 'active', label: 'Active' },
  { key: 'completed', label: 'Completed' },
  { key: 'cancelled', label: 'Cancelled' },
]

const EMPTY: Record<OrderTab, { title: string; text: string }> = {
  active: { title: 'No active orders', text: 'Orders you place show up here while they are on their way.' },
  completed: { title: 'No completed orders yet', text: 'Delivered orders are kept here.' },
  cancelled: { title: 'Nothing cancelled', text: 'Cancelled and refunded orders are kept here.' },
}

function placed(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

function OrderCard({ order, onPress }: { order: CustomerOrder; onPress: () => void }) {
  const { t, touch } = useDesign()
  const first = order.items[0]
  const label = statusLabel(order.status)
  const more = order.items.length - 1
  return (
    <Box style={{ gap: 12 }}>
      <View style={styles.apart}>
        <Txt bold variant="small">{orderRef(order.id)}</Txt>
        <StatusPill label={label} tone={statusTone(order.status)} />
      </View>
      <View style={styles.apart}>
        {first?.product_image_url ? (
          <Image
            source={{ uri: first.product_image_url }}
            resizeMethod="resize"
            accessibilityIgnoresInvertColors
            style={[styles.thumb, { backgroundColor: t.soft }]}
          />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty, { backgroundColor: t.soft }]}>
            <Icon name="box" size={22} color={t.muted} />
          </View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold variant="small" numberOfLines={1} style={{ fontSize: 15 }}>{order.vendor_name ?? 'Order'}</Txt>
          <Txt variant="caption" color="muted" numberOfLines={1}>
            {first ? first.product_name : 'Order'}
            {more > 0 ? ` and ${more} more` : ''}
          </Txt>
        </View>
        <Money label={formatKobo(order.total_kobo + order.delivery_fee_kobo)} size={15} />
      </View>
      <Divider />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View order ${orderRef(order.id)}, ${label}`}
        onPress={onPress}
        style={[styles.apart, { minHeight: touch }]}
      >
        <Txt variant="caption" color="muted">{placed(order.created_at)}</Txt>
        <View style={styles.view}>
          <Txt bold color="blue" variant="small">View order</Txt>
          <Icon name="right" size={16} color={t.blue} />
        </View>
      </Pressable>
    </Box>
  )
}

export function OrdersList() {
  const router = useRouter()
  const { t, touch } = useDesign()
  const [tab, setTab] = useState<OrderTab>('active')
  const { isAuthenticated } = useSession()
  const { data: unreadCount } = useUnreadNotifications({ enabled: isAuthenticated })
  const unread = unreadCount ?? 0
  const { data, isLoading, isError, isRefetching, refetch } = useOrders()

  const buckets = useMemo(() => {
    const out: Record<OrderTab, CustomerOrder[]> = { active: [], completed: [], cancelled: [] }
    for (const o of data?.items ?? []) out[orderTab(o.status)].push(o)
    return out
  }, [data])
  const orders = buckets[tab]

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <BigTitle
        title="My orders"
        right={
          <SquareBtn
            icon="bell"
            label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'}
            dot={unread > 0}
            onPress={() => router.push('/profile/notifications')}
          />
        }
      />
      <View accessibilityRole="tablist" style={styles.tabs}>
        {TABS.map(({ key, label }) => {
          const selected = tab === key
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityLabel={`${label}, ${buckets[key].length}`}
              accessibilityState={{ selected }}
              onPress={() => setTab(key)}
              style={[
                styles.tab,
                { minHeight: touch, backgroundColor: selected ? t.faint : t.bg, borderColor: selected ? t.blue : t.line },
              ]}
            >
              <Txt bold variant="small" style={{ color: selected ? t.blue : t.ink }}>{label}</Txt>
            </Pressable>
          )
        })}
      </View>

      {isLoading ? (
        <View style={styles.list}>
          {[0, 1, 2].map((i) => (
            <ShimmerBlock key={i} height={150} radius={18} />
          ))}
        </View>
      ) : isError && !data ? (
        <View style={styles.centered}>
          <EmptyBlock
            icon="offline"
            tone="danger"
            title="Couldn’t load your orders"
            text="Check your connection and try again."
            action="Try again"
            onAction={() => void refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(o) => o.id}
          contentContainerStyle={orders.length ? styles.list : styles.centered}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={t.primary} />}
          renderItem={({ item }) => <OrderCard order={item} onPress={() => router.push(`/orders/${item.id}`)} />}
          ListEmptyComponent={
            <EmptyBlock
              icon="box"
              title={data?.items.length ? EMPTY[tab].title : 'No orders yet'}
              text={data?.items.length ? EMPTY[tab].text : 'Your purchases and delivery updates will appear here.'}
              action={data?.items.length ? undefined : 'Explore products'}
              onAction={() => router.navigate('/')}
            />
          }
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  apart: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  view: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: EDGE, paddingBottom: 12 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: 13, paddingHorizontal: 6 },
  list: { paddingHorizontal: EDGE, paddingBottom: 30, gap: 15 },
  centered: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: EDGE },
  thumb: { width: 58, height: 58, borderRadius: 13 },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
})
