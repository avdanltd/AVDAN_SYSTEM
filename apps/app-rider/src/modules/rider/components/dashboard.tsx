import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  BlockTitle, Box, Btn, EmptyBlock, Icon, Pill, StatusBanner, Txt,
  isToday, useDesign, useNetworkStatus, useSession, type IconName,
} from '@avdan/mobile'

import { ErrorCard, LoadingBlocks } from '@/components/screen-frame'
import { useRiderProfile } from '../hooks/use-availability'
import { useGoOnline } from '../hooks/use-go-online'
import { useRiderOrders, useRiderOrderHistory } from '../hooks/use-rider-orders'
import { useLocationBroadcast } from '../hooks/use-location-broadcast'
import { useLiveLocation } from '../hooks/use-live-location'
import { StatusToggle } from './status-toggle'
import { LocationSheets } from './location-sheets'
import { DeliveryMap } from './delivery-map'
import { OrderCard } from './order-card'
import { HUB_STATUSES, openAddressInMaps, openPointInMaps, revealsAddress } from '../lib/order-view'
import { ORDER_ACTIONS, type RiderOrder } from '../types'

function firstName(name: string | null | undefined): string {
  return name?.trim().split(/\s+/)[0] || 'there'
}

function greeting(): string {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export function Dashboard() {
  const router = useRouter()
  const { t } = useDesign()
  const { user } = useSession()
  const connected = useNetworkStatus()

  const profile = useRiderProfile()
  const go = useGoOnline()
  const orders = useRiderOrders()
  const { data: history, refetch: refetchHistory } = useRiderOrderHistory()

  const isOnline = profile.data?.online ?? false
  useLocationBroadcast(isOnline)
  // Separate watch from the broadcast hook above: that one only POSTs the coordinate to
  // dispatch and never exposes it back to the component. Both are gated on the same
  // `isOnline` flag, so there's never a location watch running while the rider is offline.
  const riderLocation = useLiveLocation(isOnline)

  // The server's queue is the definition of "active"; lead with the one needing the rider.
  const active = orders.data ?? []
  const current = active.find((o) => ORDER_ACTIONS[o.status]) ?? active[0]

  // Counted from history, not the active list: a delivered order leaves the active queue the
  // instant it is delivered, so counting DELIVERED there always yielded zero.
  const doneToday = history?.filter((o) => o.status !== 'CANCELLED' && o.status !== 'FAILED_DELIVERY' && isToday(o.updated_at)).length ?? 0

  const refetchAll = () => {
    void profile.refetch()
    void orders.refetch()
    void refetchHistory()
  }

  const firstLoad = (!profile.data && profile.isLoading) || (!orders.data && orders.isLoading)
  const failed = (!profile.data && profile.isError) || (!orders.data && orders.isError)

  return (
    <View style={{ flex: 1 }}>
      {!connected ? (
        <StatusBanner
          inset
          tone="warn"
          title="No internet connection"
          text={isOnline ? 'Online status may not be up to date' : 'Changes are paused'}
          action="Retry"
          onAction={refetchAll}
        />
      ) : null}
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={orders.isRefetching} onRefresh={refetchAll} tintColor={t.blue} />}
      >
        {firstLoad ? (
          <LoadingBlocks />
        ) : failed ? (
          <ErrorCard onRetry={refetchAll} />
        ) : (
          <>
            <View style={styles.greet}>
              <View style={{ flex: 1 }}>
                <Txt variant="small" color="muted">{greeting()},</Txt>
                <Txt variant="hero" accessibilityRole="header" numberOfLines={1}>{firstName(user?.name)}</Txt>
              </View>
              {user?.status === 'active' ? <Pill label="Verified" tone="ok" icon="check" /> : null}
            </View>

            <View style={styles.availability}>
              <View accessible={false} style={[styles.ring, { width: 170, height: 170, top: -70, right: -50 }]} />
              <View accessible={false} style={[styles.ring, { width: 120, height: 120, top: -45, right: -25 }]} />
              <View style={styles.chip}>
                <View style={[styles.indicator, { backgroundColor: isOnline ? '#85ebbe' : '#b0bdd2' }]} />
                <Txt bold color="white" style={{ fontSize: 12 }}>{isOnline ? 'ONLINE' : 'OFFLINE'}</Txt>
              </View>
              <Txt variant="section" color="white">{isOnline ? 'Accepting deliveries' : 'Not accepting deliveries'}</Txt>
              <Txt variant="small" style={styles.help}>
                {isOnline
                  ? 'You are visible to dispatch. Your location is shared while online.'
                  : 'Go online when you are ready to receive new assignments.'}
              </Txt>
              <StatusToggle isOnline={isOnline} isPending={go.isPending} onToggle={(next) => void go.toggle(next)} />
            </View>

            <View style={styles.tiles}>
              <Tile icon="box" value={active.length} label="Active orders" onPress={() => router.push('/orders')} />
              <Tile icon="trend" gold value={doneToday} label="Done today" onPress={() => router.push('/orders')} />
            </View>

            <BlockTitle title="Active delivery" link="View all" onLink={() => router.push('/orders')} />

            {current ? (
              <>
                <ActiveCard order={current} rider={riderLocation} showMap={isOnline} />
                {active.length > 1 ? (
                  <Btn
                    small
                    variant="secondary"
                    label={`+${active.length - 1} more active ${active.length === 2 ? 'order' : 'orders'}`}
                    onPress={() => router.push('/orders')}
                  />
                ) : null}
              </>
            ) : (
              <Box style={{ backgroundColor: t.soft }}>
                <EmptyBlock
                  icon="pin"
                  title="No active deliveries"
                  text={isOnline ? 'New assignments will appear here.' : 'Go online to receive new assignments.'}
                />
              </Box>
            )}
          </>
        )}
      </ScrollView>
      <LocationSheets sheet={go.sheet} onAllow={() => void go.allow()} onClose={go.closeSheet} />
    </View>
  )
}

function Tile({ icon, value, label, gold, onPress }: { icon: IconName; value: number; label: string; gold?: boolean; onPress: () => void }) {
  const { t } = useDesign()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      onPress={onPress}
      style={[styles.tile, { borderColor: t.line }]}
    >
      <View style={[styles.tileIcon, { backgroundColor: gold ? t.warnbg : t.faint }]}>
        <Icon name={icon} size={18} color={gold ? t.warn : t.blue} />
      </View>
      <Txt variant="hero">{String(value)}</Txt>
      <Txt variant="small" color="muted">{label}</Txt>
    </Pressable>
  )
}

/** The list's order card, with the dashboard's two shortcuts and the to-hub map under it. */
function ActiveCard({ order, rider, showMap }: { order: RiderOrder; rider: ReturnType<typeof useLiveLocation>; showMap: boolean }) {
  const router = useRouter()
  // Only the customer leg shows or navigates to the customer's address; hub stages go to the hub.
  const customerLeg = revealsAddress(order)
  const { hub_lat: hubLat, hub_lng: hubLng } = order
  const hub = HUB_STATUSES.has(order.status) && hubLat != null && hubLng != null ? { lat: hubLat, lng: hubLng } : null
  const navigate = customerLeg
    ? () => openAddressInMaps(order.delivery_address)
    : hub
      ? () => openPointInMaps(hub.lat, hub.lng)
      : undefined
  const open = () => router.push(`/orders/${order.id}`)

  return (
    <View style={{ gap: 10 }}>
      <OrderCard order={order} onPress={open} />
      {/* A live map needs coordinates: the hub has them, the customer address may be text only. */}
      {showMap && !customerLeg && hub ? (
        <DeliveryMap rider={rider} destination={{ ...hub, label: order.hub_name ?? 'Drop-off hub' }} />
      ) : null}
      <View style={styles.actions}>
        <Btn label="Navigate" icon="pin" variant="secondary" disabled={!navigate} onPress={navigate} style={{ flex: 1 }} />
        <Btn
          label={ORDER_ACTIONS[order.status] ? 'Take action' : 'View'}
          variant={ORDER_ACTIONS[order.status] ? 'primary' : 'secondary'}
          iconRight="right"
          onPress={open}
          style={{ flex: 1 }}
        />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  container: { padding: 16, gap: 14, paddingBottom: 28 },
  greet: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  availability: { backgroundColor: '#102c70', borderRadius: 20, padding: 16, gap: 8, overflow: 'hidden' },
  ring: { position: 'absolute', borderRadius: 100, borderWidth: 18, borderColor: 'rgba(255,255,255,0.06)' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  indicator: { width: 8, height: 8, borderRadius: 4 },
  help: { color: '#dbe7ff', marginBottom: 6 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderWidth: 1, borderRadius: 16, padding: 12, gap: 4 },
  tileIcon: { width: 33, height: 33, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 10 },
})
