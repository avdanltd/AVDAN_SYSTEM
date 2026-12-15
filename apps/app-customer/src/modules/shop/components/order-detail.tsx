import { useState } from 'react'
import { Image, Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useIsFocused, useRouter, type Href } from 'expo-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import {
  ActionBar,
  Box,
  Btn,
  Chip,
  Divider,
  EmptyBlock,
  Field,
  Icon,
  LinkBtn,
  Money,
  Notice,
  ShimmerBlock,
  Sheet,
  StatusPill,
  Toolbar,
  Txt,
  formatDateTime,
  designFont,
  formatKobo,
  orderRef,
  toast,
  useDesign,
  type IconName,
} from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

import { statusLabel } from '@/constants/status'
import { useOrder } from '../hooks/use-shop'
import { useOrderReviews } from '../hooks/use-reviews'
import { useCheckout } from '../hooks/use-checkout'
import { useOrderTracking } from '../hooks/use-order-tracking'
import { journey } from '../lib/order-journey'
import { canDispute, statusNote, statusTone, TRACKABLE_STATUSES } from '../lib/order-status-ui'
import { ordersService } from '../services/orders.service'
import { shopService } from '../services/shop.service'
import type { CustomerOrder } from '../types'

const EDGE = 18

const DISPUTE_REASONS = ['Wrong item received', 'Item damaged', 'Item missing', 'Not as described', 'Other'] as const

const NOTE_ICON: Record<string, IconName> = { ok: 'check', info: 'truck', warn: 'info', danger: 'info', other: 'info', soft: 'info' }

const STAGE_TEXT = {
  to_vendor: 'Heading to the store',
  to_hub: 'On the way to our hub for a quality check',
  at_hub: 'At our hub for a quality check',
  to_customer: 'On the way to you',
} as const

function Timeline({ order }: { order: CustomerOrder }) {
  const { t } = useDesign()
  const { steps, current, halted } = journey(order.status, order.events)
  if (halted || current < 0) return null
  return (
    <View accessibilityLabel="Order progress" style={{ gap: 0 }}>
      {steps.map((step, i) => {
        const isCurrent = i === current
        const reached = step.done
        return (
          <View key={step.label} style={styles.stepRow} accessibilityLabel={`${step.label}${reached ? ', done' : ''}`}>
            <View style={styles.rail}>
              <View
                style={[
                  styles.stepDot,
                  { backgroundColor: reached ? t.primary : t.bg, borderColor: reached || isCurrent ? t.primary : t.line },
                ]}
              >
                {reached ? <Icon name="check" size={14} color="#ffffff" /> : <Txt bold variant="caption" color="muted">{i + 1}</Txt>}
              </View>
              {i < steps.length - 1 ? <View style={[styles.stepLine, { backgroundColor: i < current ? t.primary : t.line }]} /> : null}
            </View>
            <View style={{ flex: 1, paddingBottom: 14 }}>
              <Txt bold style={{ color: reached ? t.ink : t.muted }}>{step.label}</Txt>
              <Txt variant="caption" color="muted">{step.at ? formatDateTime(step.at) : '—'}</Txt>
            </View>
          </View>
        )
      })}
    </View>
  )
}

function CostLine({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.apart}>
      <Txt variant="small" color={bold ? 'ink' : 'muted'} bold={bold}>{label}</Txt>
      <Money label={value} size={bold ? 17 : 14} />
    </View>
  )
}

export function OrderDetail({ orderId }: { orderId: string }) {
  const router = useRouter()
  const { t, isDark } = useDesign()
  const queryClient = useQueryClient()
  const focused = useIsFocused()
  const { data: order, isLoading, isError, refetch } = useOrder(orderId)
  const { payExistingOrder, isBusy } = useCheckout()
  const reviews = useOrderReviews(orderId)
  const tracking = useOrderTracking(orderId, focused && !!order && TRACKABLE_STATUSES.has(order.status))
  const [confirmingCancel, setConfirmingCancel] = useState(false)
  const [disputing, setDisputing] = useState(false)
  const [reason, setReason] = useState<string>(DISPUTE_REASONS[0])
  const [details, setDetails] = useState('')

  const refreshOrder = () => {
    void queryClient.invalidateQueries({ queryKey: ['customer-order', orderId] })
    void queryClient.invalidateQueries({ queryKey: ['customer-orders'] })
  }

  const cancel = useMutation({
    mutationFn: () => shopService.cancelOrder(orderId),
    onSuccess: () => {
      setConfirmingCancel(false)
      refreshOrder()
    },
    onError: (e: Error) => {
      setConfirmingCancel(false)
      toast.error('Could not cancel this order', e.message)
    },
  })

  const dispute = useMutation({
    mutationFn: () => ordersService.raiseDispute({ order_id: orderId, reason, description: details.trim() }),
    onSuccess: () => {
      setDisputing(false)
      setDetails('')
      toast.success('Dispute submitted', 'We will review it and update you here.')
      refreshOrder()
    },
    onError: (e: Error) => toast.error('Could not open the dispute', e.message),
  })

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Order" onBack={() => router.back()} />
        <View style={{ padding: EDGE, gap: 16 }}>
          <ShimmerBlock height={28} width="55%" />
          <ShimmerBlock height={56} radius={14} />
          <ShimmerBlock height={180} radius={18} />
          <ShimmerBlock height={120} radius={18} />
        </View>
      </View>
    )
  }

  if (isError || !order) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <Toolbar title="Order" onBack={() => router.back()} />
        <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: EDGE }}>
          <EmptyBlock
            icon="box"
            title="Order not found"
            text="This order may have been removed, you may not have access to it, or the connection dropped."
            action="Try again"
            onAction={() => void refetch()}
          />
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Go back" size={15} onPress={() => router.back()} />
          </View>
        </View>
      </View>
    )
  }

  const address = [order.delivery_address.street, order.delivery_address.city, order.delivery_address.state].filter(Boolean).join(', ')
  const total = order.total_kobo + order.delivery_fee_kobo
  const note = statusNote(order.status)
  const label = statusLabel(order.status)
  const paid = order.events?.some((e) => e.to_state === 'PAID') ?? false
  const trackable = TRACKABLE_STATUSES.has(order.status)
  const review = reviews.data
  const reviewable = !!review?.eligible
  const reviewDone = reviewable && review.products.every((p) => !!p.review) && !!review.vendor && (!review.rider_reviewable || !!review.rider)
  const helpHref = '/profile/help' as Href

  const handlePay = async () => {
    const outcome = await payExistingOrder(order.id)
    if (outcome?.paid) router.replace(`/orders/${order.id}`)
  }

  const actions = (() => {
    if (order.status === 'PENDING') {
      return (
        <>
          <Btn label="Cancel order" variant="secondary" disabled={isBusy || cancel.isPending} onPress={() => setConfirmingCancel(true)} style={{ flex: 1 }} />
          <Btn label="Pay now" busy={isBusy} busyLabel="Opening payment" onPress={() => void handlePay()} style={{ flex: 1 }} />
        </>
      )
    }
    if (trackable) {
      return <Btn label="Track order" icon="locate" onPress={() => router.push(`/orders/${order.id}/track` as Href)} style={{ flex: 1 }} />
    }
    if (reviewable) {
      return (
        <>
          {canDispute(order.status) ? <Btn label="Dispute" variant="secondary" onPress={() => setDisputing(true)} style={{ flex: 1 }} /> : null}
          <Btn
            label={reviewDone ? 'View your review' : 'Review order'}
            variant={reviewDone ? 'secondary' : 'primary'}
            onPress={() => router.push(`/orders/${order.id}/review` as Href)}
            style={{ flex: 1 }}
          />
        </>
      )
    }
    if (canDispute(order.status)) {
      return <Btn label="Dispute" variant="secondary" onPress={() => setDisputing(true)} style={{ flex: 1 }} />
    }
    if (order.status === 'CANCELLED' || order.status === 'VENDOR_REJECTED' || order.status === 'FAILED_DELIVERY') {
      return <Btn label="Browse products" onPress={() => router.navigate('/products')} style={{ flex: 1 }} />
    }
    if (order.status === 'DISPUTED') {
      return <Btn label="Contact support" onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAILS.customer}`)} style={{ flex: 1 }} />
    }
    return <Btn label="Get help" variant="secondary" onPress={() => router.push(helpHref)} style={{ flex: 1 }} />
  })()

  const first = order.items[0]

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title={`Order ${orderRef(order.id)}`} onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.apart}>
          <Txt variant="title" numberOfLines={2} style={{ flex: 1 }}>{order.vendor_name ?? 'Your order'}</Txt>
          <StatusPill label={label} tone={statusTone(order.status)} />
        </View>
        {note.text ? <Notice tone={note.tone} icon={NOTE_ICON[note.tone] ?? 'info'}>{note.text}</Notice> : null}

        <Timeline order={order} />

        {order.delivery_code ? (
          <View style={[styles.code, { backgroundColor: t.faint }]} accessibilityLabel={`Delivery code ${order.delivery_code.split('').join(' ')}`}>
            <Txt bold variant="small" color="blue">Delivery code</Txt>
            <Txt style={{ fontSize: 40, lineHeight: 46, letterSpacing: 10, color: isDark ? t.ink : t.blue, fontFamily: designFont.bold }}>{order.delivery_code}</Txt>
            <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>Give this code to the rider only once you have received your order.</Txt>
          </View>
        ) : null}

        {tracking.rider ? (
          <Box style={{ gap: 10 }}>
            <View style={styles.apart}>
              <View style={[styles.avatar, { backgroundColor: t.faint }]}>
                <Icon name="truck" size={21} color={t.blue} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt variant="caption" color="muted">Your rider{tracking.connected ? ' · Live' : ''}</Txt>
                <Txt bold>{tracking.rider.name ?? 'Assigned rider'}</Txt>
                {tracking.stage ? (
                  <Txt variant="caption" color="muted">
                    {tracking.stage === 'to_customer' && tracking.etaSeconds != null
                      ? `Arriving in about ${Math.max(1, Math.round(tracking.etaSeconds / 60))} min`
                      : STAGE_TEXT[tracking.stage]}
                  </Txt>
                ) : null}
              </View>
              {tracking.rider.phone ? (
                <Btn small variant="secondary" icon="phone" label="Call" onPress={() => void Linking.openURL(`tel:${tracking.rider?.phone}`)} />
              ) : null}
            </View>
          </Box>
        ) : null}

        <Box style={{ gap: 12 }}>
          <Txt bold>Items ({order.items.length})</Txt>
          {order.items.map((item) => (
            <View key={item.id} style={styles.apart}>
              {item.product_image_url ? (
                <Image source={{ uri: item.product_image_url }} resizeMethod="resize" accessibilityIgnoresInvertColors style={[styles.itemThumb, { backgroundColor: t.soft }]} />
              ) : (
                <View style={[styles.itemThumb, styles.center, { backgroundColor: t.soft }]}>
                  <Icon name="box" size={20} color={t.muted} />
                </View>
              )}
              <View style={{ flex: 1, gap: 2 }}>
                <Txt bold variant="small" numberOfLines={2}>{item.product_name}</Txt>
                <Txt variant="caption" color="muted">Qty {item.quantity} · {formatKobo(item.price_kobo)} each</Txt>
              </View>
              <Money label={formatKobo(item.subtotal_kobo)} size={14} />
            </View>
          ))}
        </Box>

        {address ? (
          <Box style={{ gap: 6 }}>
            <View style={styles.row}>
              <Icon name="pin" size={19} color={t.blue} />
              <Txt bold>Delivering to</Txt>
            </View>
            <Txt variant="small">{address}</Txt>
            {order.delivery_address.phone ? <Txt variant="small" color="muted">{order.delivery_address.phone}</Txt> : null}
            {order.delivery_address.notes ? <Txt variant="small" color="muted">Note: {order.delivery_address.notes}</Txt> : null}
          </Box>
        ) : null}

        <Box style={{ gap: 10 }}>
          <CostLine label="Items" value={formatKobo(order.total_kobo)} />
          <CostLine label="Delivery" value={formatKobo(order.delivery_fee_kobo)} />
          <Divider />
          <CostLine label="Order total" value={formatKobo(total)} bold />
          {order.status === 'PENDING' || paid ? (
            <View style={styles.apart}>
              <Txt variant="small" color="muted">{paid ? 'Paid via' : 'Payment'}</Txt>
              <Txt bold variant="small">{paid ? 'Paystack' : 'Awaiting payment'}</Txt>
            </View>
          ) : null}
        </Box>

        <Pressable accessibilityRole="button" accessibilityLabel="Get help with this order" onPress={() => router.push(helpHref)} style={styles.help}>
          <Txt bold color="blue" variant="small">Get help with this order</Txt>
          <Icon name="right" size={16} color={t.blue} />
        </Pressable>
      </ScrollView>

      <ActionBar inset>
        <View style={styles.actions}>{actions}</View>
      </ActionBar>

      <Sheet visible={confirmingCancel} title="Cancel this order?" onClose={() => setConfirmingCancel(false)}>
        <View style={[styles.apart, { gap: 12 }]}>
          {first?.product_image_url ? (
            <Image source={{ uri: first.product_image_url }} resizeMethod="resize" accessibilityIgnoresInvertColors style={[styles.itemThumb, { backgroundColor: t.soft }]} />
          ) : null}
          <Txt bold style={{ flex: 1 }}>{order.vendor_name ?? 'Your order'}</Txt>
        </View>
        <Txt color="muted">Are you sure you want to cancel this order? This can’t be undone. Your other orders will stay active.</Txt>
        <Btn label="Cancel order" variant="danger" busy={cancel.isPending} busyLabel="Cancelling" onPress={() => cancel.mutate()} />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Keep my order" size={15} onPress={() => setConfirmingCancel(false)} />
        </View>
      </Sheet>

      <Sheet visible={disputing} title="Raise a dispute" onClose={() => setDisputing(false)}>
        <Txt bold>Reason</Txt>
        <View style={styles.chips}>
          {DISPUTE_REASONS.map((r) => (
            <Chip key={r} label={r} selected={reason === r} onPress={() => setReason(r)} />
          ))}
        </View>
        <Field
          label="Details"
          placeholder="Describe what happened"
          value={details}
          onChangeText={setDetails}
          multiline
          maxLength={1000}
          style={{ minHeight: 84, textAlignVertical: 'top' }}
          error={details.length > 0 && details.trim().length < 10 ? 'Add a little more detail (at least 10 characters).' : undefined}
        />
        <Btn
          label="Submit dispute"
          busy={dispute.isPending}
          busyLabel="Submitting"
          disabled={details.trim().length < 10}
          onPress={() => dispute.mutate()}
        />
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 6, paddingBottom: 26, gap: 20 },
  apart: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  center: { alignItems: 'center', justifyContent: 'center' },
  stepRow: { flexDirection: 'row', gap: 12 },
  rail: { alignItems: 'center', width: 28 },
  stepDot: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  stepLine: { width: 2, flex: 1, minHeight: 14 },
  code: { borderRadius: 18, padding: 16, alignItems: 'center', gap: 4 },
  avatar: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  itemThumb: { width: 50, height: 50, borderRadius: 12 },
  help: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 44 },
  actions: { flexDirection: 'row', gap: 10 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
