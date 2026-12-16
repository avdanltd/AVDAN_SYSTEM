import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react'
import { AppState, Image, Keyboard, KeyboardAvoidingView, Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  ActionBar, ApiClientError, Box, Btn, EmptyBlock, Icon, Money, NetworkBanner, Pill, ShimmerBlock, Sheet,
  Toolbar, Txt, formatDateTime, formatKobo, orderRef, useDesign, useNetworkStatus, type IconName,
} from '@avdan/mobile'

import { statusLabel, statusTone } from '@/constants/status'
import { useLiveLocation } from '../hooks/use-live-location'
import { useOrderAction } from '../hooks/use-order-actions'
import { useRiderOrder } from '../hooks/use-rider-orders'
import {
  HUB_STATUSES, addressLine, journeyFor, openAddressInMaps, openPointInMaps, revealsAddress, statusNotice, toneIcon
} from '../lib/order-view'
import { ORDER_ACTIONS, type RiderOrder } from '../types'
import { CODE_LENGTH, DeliveryCode } from './delivery-code'
import { DeliveryMap } from './delivery-map'
import { NewPickupAlert } from './new-pickup-alert'
import { OrderJourney } from './order-journey'

function CardHead({ icon, eyebrow, title }: { icon: IconName; eyebrow?: string; title: string }) {
  const { t } = useDesign()
  return (
    <View style={styles.cardHead}>
      <View style={[styles.tile, { backgroundColor: t.faint }]}><Icon name={icon} size={20} color={t.blue} /></View>
      <View style={{ flex: 1 }}>
        {eyebrow ? <Txt variant="caption" color="muted">{eyebrow}</Txt> : null}
        <Txt variant="title" accessibilityRole="header" style={{ fontSize: 16 }}>{title}</Txt>
      </View>
    </View>
  )
}

function InfoNote({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  const { t } = useDesign()
  return (
    <View style={[styles.note, { backgroundColor: t.faint, borderColor: t.line }]}>
      <Icon name={icon} size={18} color={t.blue} />
      <View style={{ flex: 1, gap: 2 }}>
        <Txt bold color="blue" style={{ fontSize: 13 }}>{title}</Txt>
        <Txt variant="small" color="blue">{children}</Txt>
      </View>
    </View>
  )
}

function Items({ order }: { order: RiderOrder }) {
  const { t } = useDesign()
  return (
    <Box style={{ gap: 4 }}>
      <CardHead icon="box" title={`Items (${order.items.length})`} />
      {order.items.map((item) => (
        <View key={item.id} style={[styles.item, { borderBottomColor: t.line }]}>
          {item.product_image_url ? (
            <Image resizeMethod="resize" source={{ uri: item.product_image_url }} style={[styles.thumb, { backgroundColor: t.soft }]} accessibilityIgnoresInvertColors />
          ) : (
            <View style={[styles.thumb, styles.noThumb, { backgroundColor: t.soft }]}><Icon name="box" size={20} color={t.muted} /></View>
          )}
          <View style={{ flex: 1 }}>
            <Txt bold numberOfLines={3} style={{ fontSize: 14 }}>{item.product_name}</Txt>
            <Txt variant="caption" color="muted">{item.quantity} ×</Txt>
          </View>
          <Money label={formatKobo(item.subtotal_kobo)} size={14} />
        </View>
      ))}
      <View style={styles.total}>
        <Txt variant="small" color="muted">Order total</Txt>
        <Money label={formatKobo(order.total_kobo)} size={18} />
      </View>
      <View style={styles.total}>
        <Txt variant="small" color="muted">Your delivery fee</Txt>
        <Money label={formatKobo(order.delivery_fee_kobo)} size={18} color="green" />
      </View>
    </Box>
  )
}

function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setOpen(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setOpen(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  return open
}

export function OrderDetail({ orderId }: { orderId: string }) {
  const router = useRouter()
  const { t } = useDesign()
  const online = useNetworkStatus()
  const { data: order, error, isError, dataUpdatedAt, refetch } = useRiderOrder(orderId)
  const { execute, isPending, pendingAction, codeError, codeLocked, clearCodeError } = useOrderAction(orderId)
  const [code, setCode] = useState('')
  const [confirmFail, setConfirmFail] = useState(false)
  const keyboardOpen = useKeyboardOpen()
  const root = useRef<ComponentRef<typeof View>>(null)
  const [topOffset, setTopOffset] = useState(0)

  const showHub = !!order?.hub_id && HUB_STATUSES.has(order.status)
  // Only the hub has coordinates, so only that leg gets a live position and map. Called ahead of
  // the early returns below, per the rules of hooks.
  const riderLocation = useLiveLocation(showHub && order?.hub_lat != null && order.hub_lng != null)

  // The order moves while the app is in the background: re-read it on the way back.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetch()
    })
    return () => sub.remove()
  }, [refetch])

  const back = () => (router.canGoBack() ? router.back() : router.replace('/orders'))
  const retry = () => void refetch()
  const toolbar = (
    <>
      <Toolbar title="Order detail" onBack={back} />
      <NewPickupAlert />
    </>
  )

  const gone = error instanceof ApiClientError && (error.status === 403 || error.status === 404)
  if (gone || !order) {
    return (
      <View style={[styles.screen, { backgroundColor: t.bg }]}>
        {toolbar}
        {gone ? (
          <View style={styles.body}>
            <EmptyBlock
              icon="alert"
              // Data we once had means it was ours and has since been taken away.
              title={order ? 'Assignment no longer available' : 'Order not found'}
              text={order ? 'This order is no longer assigned to you.' : 'This order could not be found.'}
              action="Back to orders"
              onAction={() => router.replace('/orders')}
            />
          </View>
        ) : isError || !online ? (
          <View style={styles.body}>
            <EmptyBlock
              tone="danger"
              icon={online ? 'alert' : 'offline'}
              title={online ? 'Could not load this order' : 'You’re offline'}
              text="Check your connection and try again."
              action="Try again"
              onAction={retry}
            />
          </View>
        ) : (
          <View style={styles.body} accessibilityRole="progressbar" accessibilityLabel="Loading order">
            <ShimmerBlock height={130} radius={18} />
            <ShimmerBlock height={190} radius={18} />
            <ShimmerBlock height={190} radius={18} />
          </View>
        )}
      </View>
    )
  }

  const actions = ORDER_ACTIONS[order.status] ?? []
  const primary = actions.find((a) => a.variant === 'default')
  const canFail = actions.some((a) => a.action === 'fail')
  const delivering = order.status === 'OUT_FOR_DELIVERY'
  const customerLeg = revealsAddress(order)
  const phone = delivering && customerLeg ? order.delivery_address.phone : null
  const notice = statusNotice(order.status)
  const steps = journeyFor(order.status)
  const tone = statusTone(order.status)
  const icon = toneIcon(tone)

  return (
    <View ref={root} style={[styles.screen, { backgroundColor: t.bg }]} onLayout={() => root.current?.measureInWindow((_x, y) => setTopOffset(y))}>
      <KeyboardAvoidingView style={styles.screen} behavior="padding" keyboardVerticalOffset={topOffset}>
        {toolbar}
        <NetworkBanner lastSuccessAt={dataUpdatedAt} failed={isError} onRetry={retry} inset />
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <Box style={{ gap: 10 }}>
            <View style={styles.summaryTop}>
              <View style={{ flex: 1 }}>
                <Txt variant="caption" color="muted">{orderRef(order.id)}</Txt>
                {order.customer_name ? <Txt variant="title" style={{ fontSize: 19, lineHeight: 24 }}>{order.customer_name}</Txt> : null}
              </View>
              <Pill label={statusLabel(order.status)} tone={tone} icon={icon} />
            </View>
            <View style={styles.summaryBottom}>
              <View style={{ flex: 1 }}>
                <Txt variant="caption" color="muted">Your delivery fee</Txt>
                <Money label={formatKobo(order.delivery_fee_kobo)} size={31} />
              </View>
              <Txt variant="caption" color="muted" style={{ textAlign: 'right' }}>{`Updated\n${formatDateTime(order.updated_at)}`}</Txt>
            </View>
          </Box>

          {customerLeg ? (
            <Box style={{ gap: 12 }}>
              <CardHead icon="pin" eyebrow="Delivery address" title={addressLine(order.delivery_address)} />
              {order.delivery_address.landmark ? (
                <Txt variant="small" color="muted">Landmark: {order.delivery_address.landmark}</Txt>
              ) : null}
              <Btn label="Open in Maps" icon="send" variant="secondary" onPress={() => openAddressInMaps(order.delivery_address)} />
              {phone ? (
                <Btn label="Call customer" icon="phone" variant="secondary" onPress={() => void Linking.openURL(`tel:${phone}`)} />
              ) : null}
            </Box>
          ) : null}

          {showHub ? (
            <Box style={{ gap: 12 }}>
              <CardHead icon="branch" eyebrow="Drop-off hub" title={order.hub_name ?? 'Assigned hub'} />
              {order.hub_address ? <Txt variant="small">{order.hub_address}</Txt> : null}
              {order.hub_description ? <Txt variant="small" color="muted">{order.hub_description}</Txt> : null}
              {order.hub_lat != null && order.hub_lng != null ? (
                <>
                  <DeliveryMap rider={riderLocation} destination={{ lat: order.hub_lat, lng: order.hub_lng, label: order.hub_name ?? 'Drop-off hub' }} />
                  <Btn label="Open in Maps" icon="send" variant="secondary" onPress={() => openPointInMaps(order.hub_lat!, order.hub_lng!)} />
                </>
              ) : null}
            </Box>
          ) : null}

          {HUB_STATUSES.has(order.status) ? (
            <InfoNote icon="lock" title="Delivery address protected">
              The customer address and phone appear after you collect the order from the hub.
            </InfoNote>
          ) : null}

          {notice ? <InfoNote icon={notice.icon} title={notice.title}>{notice.text}</InfoNote> : null}

          {delivering ? (
            <Box>
              <DeliveryCode
                value={code}
                onChange={(next) => {
                  setCode(next)
                  clearCodeError()
                }}
                error={codeError}
                locked={codeLocked}
                disabled={isPending}
              />
            </Box>
          ) : null}

          {steps ? (
            <Box style={{ gap: 12 }}>
              <CardHead icon="truck" title="Delivery progress" />
              <OrderJourney steps={steps} />
            </Box>
          ) : (
            <InfoNote icon="info" title={statusLabel(order.status)}>This order is no longer on the delivery path.</InfoNote>
          )}

          <Items order={order} />
        </ScrollView>

        {primary ? (
          <ActionBar inset={false}>
            <View style={{ gap: 8 }}>
              <Btn
                label={primary.label}
                icon={primary.action === 'deliver' ? 'check' : undefined}
                busy={pendingAction === primary.action}
                busyLabel={primary.action === 'deliver' ? 'Confirming…' : 'Updating…'}
                disabled={!online || isPending || (primary.action === 'deliver' && (code.length !== CODE_LENGTH || codeLocked))}
                onPress={() => execute(primary.action, code)}
              />
              {canFail && !keyboardOpen ? (
                <Btn
                  label="Report Failed Delivery"
                  icon="alert"
                  variant="danger"
                  style={{ borderWidth: 1, borderColor: t.red }}
                  busy={pendingAction === 'fail'}
                  busyLabel="Reporting…"
                  disabled={!online || isPending}
                  onPress={() => setConfirmFail(true)}
                />
              ) : null}
            </View>
          </ActionBar>
        ) : null}
      </KeyboardAvoidingView>

      {/* A stray tap while riding must not mark a delivery failed. */}
      <Sheet visible={confirmFail && canFail} title="Report failed delivery?" onClose={() => setConfirmFail(false)}>
        <Txt color="muted">
          Confirm only if the delivery could not be completed. The order will move to your history and dispatch will be notified.
        </Txt>
        <View style={styles.sheetActions}>
          <Btn label="Cancel" variant="secondary" style={{ flex: 1 }} onPress={() => setConfirmFail(false)} />
          <Btn
            label="Report failed delivery"
            variant="danger"
            style={{ flex: 1 }}
            disabled={!online || isPending}
            onPress={() => {
              setConfirmFail(false)
              execute('fail')
            }}
          />
        </View>
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 16, gap: 14, paddingBottom: 28 },
  summaryTop: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  summaryBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', gap: 9, borderWidth: 1, borderRadius: 14, padding: 13 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11, borderBottomWidth: 1 },
  thumb: { width: 48, height: 48, borderRadius: 11 },
  noThumb: { alignItems: 'center', justifyContent: 'center' },
  total: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  sheetActions: { flexDirection: 'row', gap: 10 },
})
