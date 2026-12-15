import { Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import {
  Btn,
  EmptyBlock,
  Icon,
  LinkBtn,
  MAPS_AVAILABLE,
  Pill,
  ShimmerBlock,
  Toolbar,
  Txt,
  designFont,
  orderRef,
  useDesign,
} from '@avdan/mobile'

import { useOrder } from '../hooks/use-shop'
import { useOrderTracking } from '../hooks/use-order-tracking'
import { TRACKABLE_STATUSES } from '../lib/order-status-ui'
import { TrackingMap } from './tracking-map'

const EDGE = 18
/** Under this many seconds away the rider is, for the customer's purposes, at the door. */
const ARRIVING_SECONDS = 90

const STAGE_TEXT = {
  to_vendor: 'Your rider is heading to the store to collect your order',
  to_hub: 'Your order is on its way to our quality-check hub',
  at_hub: 'Your order is at our hub for a quality check',
  to_customer: 'Your rider is on the way to you',
} as const

export function OrderTracking({ orderId }: { orderId: string }) {
  const router = useRouter()
  const { t, isDark } = useDesign()
  const { data: order, isLoading, isError, refetch, isRefetching } = useOrder(orderId)
  const tracking = useOrderTracking(orderId, !!order && TRACKABLE_STATUSES.has(order.status))

  const back = () => router.back()

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Track order" onBack={back} />
        <View style={{ padding: EDGE, gap: 14 }}>
          <ShimmerBlock height={260} radius={18} />
          <ShimmerBlock height={22} width="60%" />
          <ShimmerBlock height={64} radius={14} />
        </View>
      </View>
    )
  }

  if (isError || !order) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Track order" onBack={back} />
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: EDGE }}>
          <EmptyBlock icon="offline" tone="danger" title="Couldn’t load this delivery" text="Check your connection and try again." action="Try again" onAction={() => void refetch()} />
        </View>
      </View>
    )
  }

  const destination =
    typeof order.delivery_address.lat === 'number' && typeof order.delivery_address.lng === 'number'
      ? { lat: order.delivery_address.lat, lng: order.delivery_address.lng }
      : null
  const address = [order.delivery_address.street, order.delivery_address.city, order.delivery_address.state].filter(Boolean).join(', ')
  const viewOrder = <Btn label="View order" variant="secondary" onPress={() => router.replace(`/orders/${order.id}` as Href)} />

  // No rider position yet (or the order is not on the road): say so, never show a stale pin.
  if (!tracking.location) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Track order" onBack={back} />
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: EDGE, gap: 6 }}>
          <EmptyBlock
            icon="pin"
            title="Waiting for rider location"
            text="The route will appear once location updates are available."
            action={isRefetching ? undefined : 'Refresh'}
            onAction={() => void refetch()}
          />
          {viewOrder}
        </View>
      </View>
    )
  }

  const arriving = tracking.stage === 'to_customer' && tracking.etaSeconds != null && tracking.etaSeconds <= ARRIVING_SECONDS
  const minutes = tracking.etaSeconds != null ? Math.max(1, Math.round(tracking.etaSeconds / 60)) : null
  const heading = arriving
    ? 'Your rider is arriving'
    : tracking.stage === 'to_customer' && minutes != null
      ? `Arrival in about ${minutes} min`
      : tracking.stage
        ? STAGE_TEXT[tracking.stage]
        : 'Your order is on the way'

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Track order" onBack={back} />
      <View style={[styles.map, { backgroundColor: t.soft }]}>
        {MAPS_AVAILABLE ? (
          <TrackingMap rider={tracking.location} destination={destination} stage={tracking.stage} />
        ) : (
          <View style={styles.noMap}>
            <Icon name="locate" size={34} color={t.blue} />
            <Txt color="muted" style={{ textAlign: 'center' }}>Live map is not available in this build.</Txt>
            <LinkBtn
              label="Open rider location in Maps"
              size={15}
              onPress={() =>
                void Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${tracking.location?.lat},${tracking.location?.lng}`)
              }
            />
          </View>
        )}
        <View style={[styles.chip, { backgroundColor: t.bg, borderColor: t.line }]}>
          <Icon name="locate" size={14} color={t.blue} />
          <Txt bold variant="caption">Order {orderRef(order.id)}</Txt>
        </View>
      </View>

      <ScrollView style={[styles.panel, { backgroundColor: t.bg, borderColor: t.line }]} contentContainerStyle={styles.panelBody} showsVerticalScrollIndicator={false}>
        <View style={[styles.handle, { backgroundColor: t.line }]} />
        <View style={styles.apart}>
          <Txt variant="section" style={{ flex: 1 }} accessibilityLiveRegion="polite">{heading}</Txt>
          <Pill label={arriving ? 'Arriving' : tracking.connected ? 'Live' : 'On the way'} tone="ok" />
        </View>

        {tracking.rider ? (
          <View style={styles.apart}>
            <View style={[styles.avatar, { backgroundColor: t.faint }]}>
              <Icon name="truck" size={21} color={t.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Txt variant="caption" color="muted">Your rider</Txt>
              <Txt bold numberOfLines={1}>{tracking.rider.name ?? 'Assigned rider'}</Txt>
            </View>
            {tracking.rider.phone ? (
              <Btn small variant="secondary" icon="phone" label="Call" onPress={() => void Linking.openURL(`tel:${tracking.rider?.phone}`)} />
            ) : null}
          </View>
        ) : null}

        {order.delivery_code ? (
          <View style={[styles.code, { backgroundColor: t.faint }]} accessibilityLabel={`Delivery code ${order.delivery_code.split('').join(' ')}`}>
            <Txt bold variant="small" color="blue">Delivery code</Txt>
            <Txt style={{ fontSize: 40, lineHeight: 46, letterSpacing: 10, color: isDark ? t.ink : t.blue, fontFamily: designFont.bold }}>{order.delivery_code}</Txt>
            <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>Share this code only after you receive your order.</Txt>
          </View>
        ) : null}

        {address ? (
          <View style={styles.row}>
            <Icon name="pin" size={18} color={t.muted} />
            <Txt variant="small" style={{ flex: 1 }}>{address}</Txt>
          </View>
        ) : null}
        {viewOrder}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  map: { flex: 1, minHeight: 220, overflow: 'hidden' },
  noMap: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, padding: 24 },
  chip: { position: 'absolute', top: 12, left: EDGE, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7 },
  panel: { flexGrow: 0, maxHeight: '58%', borderTopLeftRadius: 26, borderTopRightRadius: 26, borderTopWidth: 1, marginTop: -26 },
  panelBody: { paddingHorizontal: EDGE, paddingTop: 10, paddingBottom: 24, gap: 16 },
  handle: { width: 38, height: 5, borderRadius: 12, alignSelf: 'center' },
  apart: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  avatar: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  code: { borderRadius: 18, padding: 16, alignItems: 'center', gap: 4 },
})
