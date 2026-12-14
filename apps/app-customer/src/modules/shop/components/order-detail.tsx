import { useState } from 'react'
import { Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native'
import { OrderReview } from './order-review'
import { useRouter } from 'expo-router'
import { Bike, CheckCircle2, CreditCard, MapPin, Navigation, Package, Phone, Receipt } from 'lucide-react-native'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Skeleton,
  fonts,
  formatDateTime,
  formatKobo,
  orderRef,
  radius,
  spacing,
  useTheme,
} from '@avdan/mobile'

import { statusLabel } from '@/constants/status'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useOrder } from '../hooks/use-shop'
import { shopService } from '../services/shop.service'
import { useCheckout } from '../hooks/use-checkout'
import { journey } from '../lib/order-journey'
import type { OrderEvent } from '../types'
import { useOrderTracking } from '../hooks/use-order-tracking'
import { TrackingMap } from './tracking-map'

/** Statuses where a rider is actually en route and worth opening a live WS connection for. */
const TRACKABLE_STATUSES = new Set([
  'READY_FOR_PICKUP', 'PICKED_UP', 'IN_TRANSIT_TO_HUB', 'ARRIVED_AT_HUB', 'AT_HUB',
  'QA_IN_PROGRESS', 'QA_PASSED', 'QA_FAILED', 'VENDOR_REMEDIATION', 'OUT_FOR_DELIVERY',
])

function formatEta(seconds: number): string {
  return `${Math.max(1, Math.round(seconds / 60))} min`
}

function Journey({ status, events }: { status: string; events?: OrderEvent[] }) {
  const { colors } = useTheme()
  const { steps, current, halted } = journey(status, events)

  if (halted) {
    return (
      <View style={[styles.halted, { backgroundColor: colors.destructiveMuted }]}>
        <Text style={[styles.haltedText, { color: colors.destructive }]}>{halted}</Text>
      </View>
    )
  }

  if (current < 0) {
    return (
      <Text style={[styles.pendingNote, { color: colors.mutedForeground }]}>
        Waiting for payment to confirm before this order starts moving.
      </Text>
    )
  }

  return (
    <View>
      {steps.map((step, i) => {
        const isCurrent = i === current
        return (
          <View key={step.label} style={styles.journeyRow}>
            <View style={styles.journeyRail}>
              <View style={[styles.journeyDot, { backgroundColor: step.done ? colors.primary : colors.border }]}>
                {step.done ? <CheckCircle2 size={11} color={colors.primaryForeground} /> : null}
              </View>
              {i < steps.length - 1 ? (
                <View style={[styles.journeyLine, { backgroundColor: current > i ? colors.primary : colors.border }]} />
              ) : null}
            </View>
            <View style={styles.journeyText}>
              <Text
                style={[
                  styles.journeyLabel,
                  {
                    color: isCurrent ? colors.foreground : step.done ? colors.mutedForeground : colors.subtleForeground,
                    fontFamily: isCurrent ? fonts.sansSemiBold : fonts.sans,
                  },
                ]}
              >
                {step.label}
              </Text>
              {step.at ? (
                <Text style={[styles.updated, { color: colors.subtleForeground }]}>{formatDateTime(step.at)}</Text>
              ) : null}
            </View>
          </View>
        )
      })}
    </View>
  )
}

const STAGE_TEXT = {
  to_vendor: 'Heading to the store',
  to_hub: 'On the way to our hub for a quality check',
  at_hub: 'At our hub for a quality check',
  to_customer: 'On the way to you',
} as const

export function OrderDetail({ orderId }: { orderId: string }) {
  const router = useRouter()
  const { colors } = useTheme()
  const { data: order, isLoading, isError } = useOrder(orderId)
  const { payExistingOrder, isBusy } = useCheckout()
  const queryClient = useQueryClient()
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const cancel = useMutation({
    mutationFn: () => shopService.cancelOrder(orderId),
    onSuccess: () => {
      setConfirmingCancel(false)
      void queryClient.invalidateQueries({ queryKey: ['customer-order', orderId] })
      void queryClient.invalidateQueries({ queryKey: ['customer-orders'] })
    },
    onError: () => setConfirmingCancel(false),
  })
  const tracking = useOrderTracking(orderId, !!order && TRACKABLE_STATUSES.has(order.status))

  if (isLoading) {
    return (
      <ScrollView contentContainerStyle={styles.container}>
        <Card style={styles.skeletonCard}>
          <Skeleton height={24} width="50%" />
          <Skeleton height={16} width="80%" />
        </Card>
      </ScrollView>
    )
  }

  if (isError || !order) {
    return (
      <View style={styles.centered}>
        <EmptyState
          icon={<Package size={30} color={colors.subtleForeground} />}
          title="Order not found"
          description="This order may have been removed, or you don't have access to it."
          action={<Button label="Go back" variant="outline" onPress={() => router.back()} fullWidth={false} />}
        />
      </View>
    )
  }

  const address = [order.delivery_address.street, order.delivery_address.city, order.delivery_address.state]
    .filter(Boolean)
    .join(', ')

  const handlePay = async () => {
    const outcome = await payExistingOrder(order.id)
    if (outcome?.paid) router.replace(`/orders/${order.id}`)
  }

  return (
    <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
      <Card style={styles.summary}>
        <View style={styles.summaryTop}>
          <View style={styles.summaryHeadings}>
            <Text style={[styles.ref, { color: colors.mutedForeground }]}>{orderRef(order.id)}</Text>
            <Text style={[styles.amount, { color: colors.foreground }]}>
              {formatKobo(order.total_kobo + order.delivery_fee_kobo)}
            </Text>
          </View>
          <Badge label={statusLabel(order.status)} bg={colors.primaryMuted} fg={colors.primary} />
        </View>
        <Text style={[styles.updated, { color: colors.subtleForeground }]}>
          Placed {formatDateTime(order.created_at)} · Last updated {formatDateTime(order.updated_at)}
        </Text>
        {order.vendor_name ? (
          <Text style={[styles.addressText, { color: colors.foreground }]}>From {order.vendor_name}</Text>
        ) : null}
      </Card>

      {order.delivery_code ? (
        <Card style={[styles.payCard, { backgroundColor: colors.primaryMuted }]}>
          <Text style={[styles.payTitle, { color: colors.foreground }]}>Your delivery code</Text>
          <Text style={[styles.codeText, { color: colors.primary }]}>{order.delivery_code}</Text>
          <Text style={[styles.payBody, { color: colors.mutedForeground }]}>
            Give this to the rider only when you have received your order. They need it to complete the delivery.
          </Text>
        </Card>
      ) : null}

      {order.status === 'PENDING' ? (
        <Card style={[styles.payCard, { backgroundColor: colors.warningMuted }]}>
          <Text style={[styles.payTitle, { color: colors.foreground }]}>Payment not completed</Text>
          <Text style={[styles.payBody, { color: colors.mutedForeground }]}>
            This order is saved but not paid for yet. Complete payment to send it to the seller.
          </Text>
          <Button
            label="Proceed to payment"
            onPress={handlePay}
            loading={isBusy}
            icon={<CreditCard size={16} color={colors.primaryForeground} />}
          />
          <Button
            label="Cancel order"
            variant="outline"
            onPress={() => setConfirmingCancel(true)}
            disabled={isBusy || cancel.isPending}
          />
          <ConfirmDialog
            visible={confirmingCancel}
            onClose={() => setConfirmingCancel(false)}
            title="Cancel this order?"
            description="Are you sure you want to cancel this order? This can't be undone."
            confirmLabel="Yes, cancel order"
            cancelLabel="Keep order"
            destructive
            loading={cancel.isPending}
            onConfirm={() => cancel.mutate()}
          />
        </Card>
      ) : null}

      <Card style={styles.block}>
        <View style={styles.blockHead}>
          <CheckCircle2 size={16} color={colors.primary} />
          <Text style={[styles.blockTitle, { color: colors.foreground }]}>Progress</Text>
        </View>
        <Journey status={order.status} events={order.events} />
      </Card>

      {tracking.rider && (
        <Card style={styles.block}>
          <View style={styles.blockHead}>
            <Bike size={16} color={colors.primary} />
            <Text style={[styles.blockTitle, { color: colors.foreground }]}>Your rider</Text>
            {tracking.connected && (
              <View style={[styles.liveDot, { backgroundColor: colors.successMuted }]}>
                <View style={[styles.liveDotInner, { backgroundColor: colors.success }]} />
                <Text style={[styles.liveText, { color: colors.success }]}>Live</Text>
              </View>
            )}
          </View>
          <View style={styles.riderRow}>
            <View style={styles.riderInfo}>
              <Text style={[styles.riderName, { color: colors.foreground }]}>
                {tracking.rider.name ?? 'Assigned rider'}
              </Text>
              {tracking.stage ? (
                <Text style={[styles.riderEta, { color: colors.mutedForeground }]}>
                  {tracking.stage === 'to_customer' && tracking.etaSeconds != null
                    ? `Arriving in ~${formatEta(tracking.etaSeconds)}`
                    : STAGE_TEXT[tracking.stage]}
                </Text>
              ) : null}
            </View>
            {tracking.rider.phone && (
              <Button
                label="Call"
                variant="outline"
                size="sm"
                fullWidth={false}
                icon={<Phone size={14} color={colors.foreground} />}
                onPress={() => Linking.openURL(`tel:${tracking.rider!.phone}`)}
              />
            )}
          </View>
          {tracking.location && (
            <TrackingMap
              rider={tracking.location}
              destination={
                typeof order.delivery_address.lat === 'number' && typeof order.delivery_address.lng === 'number'
                  ? { lat: order.delivery_address.lat, lng: order.delivery_address.lng }
                  : null
              }
              stage={tracking.stage}
              etaSeconds={tracking.etaSeconds}
            />
          )}
          {tracking.location && (
            <Button
              label="View rider location"
              variant="outline"
              icon={<Navigation size={16} color={colors.foreground} />}
              onPress={() =>
                Linking.openURL(
                  `https://www.google.com/maps/search/?api=1&query=${tracking.location!.lat},${tracking.location!.lng}`,
                )
              }
            />
          )}
        </Card>
      )}

      {address ? (
        <Card style={styles.block}>
          <View style={styles.blockHead}>
            <MapPin size={16} color={colors.primary} />
            <Text style={[styles.blockTitle, { color: colors.foreground }]}>Delivering to</Text>
          </View>
          <Text style={[styles.addressText, { color: colors.foreground }]}>{address}</Text>
          {order.delivery_address.phone ? (
            <Text style={[styles.addressText, { color: colors.mutedForeground }]}>{order.delivery_address.phone}</Text>
          ) : null}
          {order.delivery_address.notes ? (
            <Text style={[styles.payBody, { color: colors.mutedForeground }]}>Note: {order.delivery_address.notes}</Text>
          ) : null}
        </Card>
      ) : null}

      <Card style={styles.block}>
        <View style={styles.blockHead}>
          <Receipt size={16} color={colors.primary} />
          <Text style={[styles.blockTitle, { color: colors.foreground }]}>
            Items ({order.items.length})
          </Text>
        </View>
        {order.items.map((item, i) => (
          <View
            key={item.id}
            style={[
              styles.itemRow,
              i < order.items.length - 1 && {
                borderBottomColor: colors.border,
                borderBottomWidth: StyleSheet.hairlineWidth,
              },
            ]}
          >
            {item.product_image_url ? (
              <Image
                source={{ uri: item.product_image_url }} resizeMethod="resize"
                style={[styles.itemThumb, { borderColor: colors.border }]}
              />
            ) : (
              <View style={[styles.itemThumb, styles.itemThumbEmpty, { backgroundColor: colors.muted }]}>
                <Package size={16} color={colors.subtleForeground} />
              </View>
            )}
            <View style={[styles.qty, { backgroundColor: colors.muted }]}>
              <Text style={[styles.qtyText, { color: colors.mutedForeground }]}>
                {item.quantity}×
              </Text>
            </View>
            <View style={styles.itemName}>
              <Text style={[styles.itemTitle, { color: colors.foreground }]} numberOfLines={2}>
                {item.product_name}
              </Text>
              <Text style={[styles.updated, { color: colors.subtleForeground }]}>
                {formatKobo(item.price_kobo)} each
              </Text>
            </View>
            <Text style={[styles.itemPrice, { color: colors.mutedForeground }]}>
              {formatKobo(item.subtotal_kobo)}
            </Text>
          </View>
        ))}
        <View style={styles.feeRow}>
          <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>Delivery fee</Text>
          <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>
            {formatKobo(order.delivery_fee_kobo)}
          </Text>
        </View>
        <View style={[styles.totalRow, { borderTopColor: colors.border }]}>
          <Text style={[styles.totalLabel, { color: colors.mutedForeground }]}>Order total</Text>
          <Text style={[styles.totalValue, { color: colors.foreground }]}>
            {formatKobo(order.total_kobo + order.delivery_fee_kobo)}
          </Text>
        </View>
      </Card>

      <OrderReview orderId={order.id} />
    </ScrollView>
  )
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  centered: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  skeletonCard: { gap: spacing.md },
  summary: { gap: spacing.sm },
  summaryTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.md },
  summaryHeadings: { gap: 2, flex: 1 },
  ref: { fontFamily: fonts.sansMedium, fontSize: 12.5, letterSpacing: 0.4 },
  amount: { fontFamily: fonts.display, fontSize: 27 },
  updated: { fontFamily: fonts.sans, fontSize: 12 },
  payCard: { gap: spacing.md },
  payTitle: { fontFamily: fonts.sansSemiBold, fontSize: 15 },
  codeText: { fontFamily: fonts.sansBold, fontSize: 34, letterSpacing: 10 },
  payBody: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 19 },
  block: { gap: spacing.md },
  blockHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  blockTitle: { fontFamily: fonts.sansSemiBold, fontSize: 14.5 },
  addressText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 },
  liveDot: { flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: 'auto', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  liveDotInner: { width: 6, height: 6, borderRadius: 3 },
  liveText: { fontFamily: fonts.sansSemiBold, fontSize: 11 },
  riderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  riderInfo: { gap: 2 },
  riderName: { fontFamily: fonts.sansSemiBold, fontSize: 15 },
  riderEta: { fontFamily: fonts.sans, fontSize: 13 },
  pendingNote: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 19 },
  journeyRow: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  journeyRail: { alignItems: 'center', width: 18 },
  journeyDot: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  journeyLine: { width: 2, height: 28 },
  journeyText: { flex: 1, paddingBottom: 14, gap: 1 },
  journeyLabel: { fontSize: 14, lineHeight: 18 },
  halted: { padding: spacing.md, borderRadius: radius.md },
  haltedText: { fontFamily: fonts.sansMedium, fontSize: 13.5, lineHeight: 19 },
  itemRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  feeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: spacing.sm },
  itemThumb: { width: 40, height: 40, borderRadius: radius.sm, borderWidth: 1 },
  itemThumbEmpty: { alignItems: 'center', justifyContent: 'center', borderWidth: 0 },
  qty: { paddingHorizontal: spacing.sm, paddingVertical: 3, borderRadius: radius.sm, minWidth: 34, alignItems: 'center' },
  qtyText: { fontFamily: fonts.sansSemiBold, fontSize: 12 },
  itemName: { flex: 1, gap: 2 },
  itemTitle: { fontFamily: fonts.sansMedium, fontSize: 14, lineHeight: 19 },
  itemPrice: { fontFamily: fonts.sansSemiBold, fontSize: 13.5 },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.md,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  totalLabel: { fontFamily: fonts.sansMedium, fontSize: 13.5 },
  totalValue: { fontFamily: fonts.display, fontSize: 18 },
})
