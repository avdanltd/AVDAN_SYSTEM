import { useState, type ReactNode } from 'react'
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  ActionBar,
  ApiClientError,
  Box,
  Btn,
  EmptyBlock,
  Icon,
  Money,
  Notice,
  ShimmerBlock,
  SquareBtn,
  StatusPill,
  Toolbar,
  Txt,
  designFont,
  formatDateTime,
  formatKobo,
  orderRef,
  useDesign,
} from '@avdan/mobile'

import { statusLabel } from '@/constants/status'
import { useIsOnline, useOrderActions } from '../hooks/use-orders'
import { useVendorOrder } from '../hooks/use-vendor'
import {
  JOURNEY,
  REJECT_REASONS,
  canAcceptReject,
  canMarkReady,
  firstName,
  itemOption,
  journeyIndex,
  rejectPayload,
  statusInfo,
  type RejectReason,
} from '../lib/orders'
import type { OrderEvent, VendorOrder } from '../types'

const NOTE_MAX = 300
const REJECT_NOTE_MAX = 500

/* ── Journey ──────────────────────────────────────────────────────────────── */

/** When the order first reached any of a step's states, from the order's real event log. */
function reachedAt(events: OrderEvent[] | undefined, states: readonly string[]): string | null {
  const hit = (events ?? []).filter((e) => states.includes(e.to_state)).sort((a, b) => (a.created_at < b.created_at ? -1 : 1))[0]
  return hit ? hit.created_at : null
}

function Journey({ order }: { order: VendorOrder }) {
  const { t } = useDesign()
  const current = journeyIndex(order.status)
  if (current < 0) {
    return (
      <Notice tone={statusInfo(order.status).tone === 'danger' ? 'danger' : 'soft'} icon="info">
        This order is {statusLabel(order.status).toLowerCase()} and is not on the normal delivery path. {statusInfo(order.status).note}
      </Notice>
    )
  }
  return (
    <View accessibilityRole="list">
      {JOURNEY.map((step, i) => {
        const done = i < current
        const isCurrent = i === current
        const at = reachedAt(order.events, step.states)
        const caption = done ? 'Completed' : isCurrent ? 'Current status' : 'Not yet reached'
        return (
          <View key={step.label} style={styles.jRow} accessible accessibilityLabel={`${step.label}. ${caption}${at ? `, ${formatDateTime(at)}` : ''}`}>
            <View style={styles.jRail}>
              <View
                style={[
                  styles.jDot,
                  { borderColor: done ? t.green : isCurrent ? t.blue : t.line, backgroundColor: done ? t.greenbg : isCurrent ? t.faint : t.bg },
                ]}
              >
                {done || isCurrent ? <Icon name="check" size={12} color={done ? t.green : t.blue} strokeWidth={2.6} /> : null}
              </View>
              {i < JOURNEY.length - 1 ? <View style={[styles.jLine, { backgroundColor: done ? t.green : t.line }]} /> : null}
            </View>
            <View style={styles.jText}>
              <Txt bold={done || isCurrent} color={done || isCurrent ? 'ink' : 'muted'} style={{ fontSize: 14 }}>{step.label}</Txt>
              <Txt variant="caption" color="muted">{at && (done || isCurrent) ? `${caption} · ${formatDateTime(at)}` : caption}</Txt>
            </View>
          </View>
        )
      })}
    </View>
  )
}

/* ── Bottom panel with keyboard avoidance (the shared Sheet has none) ─────── */

function Panel({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.panelWrap}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,9,30,0.45)' }]} onPress={onClose} />
        <View accessibilityViewIsModal style={[styles.panel, { backgroundColor: t.bg, paddingBottom: 14 + insets.bottom }]}>
          <View style={[styles.handle, { backgroundColor: t.line }]} />
          <View style={styles.panelHead}>
            <Txt variant="section" accessibilityRole="header" style={{ flex: 1 }}>{title}</Txt>
            <SquareBtn icon="x" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 14 }}>{children}</ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/* ── Screen ───────────────────────────────────────────────────────────────── */

export function OrderDetail({ orderId }: { orderId: string }) {
  const router = useRouter()
  const { t } = useDesign()
  const online = useIsOnline()
  const { data: order, isLoading, isError, error, refetch } = useVendorOrder(orderId)
  const { accept, reject, markReady, isPending } = useOrderActions(orderId)

  const [rejectOpen, setRejectOpen] = useState(false)
  const [readyOpen, setReadyOpen] = useState(false)
  const [reason, setReason] = useState<RejectReason | null>(null)
  const [note, setNote] = useState('')
  const [touched, setTouched] = useState(false)

  const back = () => (router.canGoBack() ? router.back() : router.replace('/orders'))
  const toolbar = <Toolbar title="Order details" onBack={back} />

  if (isLoading) {
    return (
      <View style={styles.screen}>
        {toolbar}
        <View style={styles.body} accessibilityRole="progressbar" accessibilityLabel="Loading order">
          <ShimmerBlock height={120} radius={18} />
          <ShimmerBlock height={190} radius={18} />
          <ShimmerBlock height={80} radius={18} />
        </View>
      </View>
    )
  }

  if (isError || !order) {
    const status = error instanceof ApiClientError ? error.status : 0
    const unavailable = status === 403 || status === 404
    return (
      <View style={styles.screen}>
        {toolbar}
        <EmptyBlock
          tone="danger"
          icon={online ? 'info' : 'offline'}
          title={unavailable ? 'This order is unavailable' : online ? 'Couldn’t load this order' : 'You’re offline'}
          text={unavailable ? 'It may not exist, or it does not belong to your store.' : 'Check your connection and try again.'}
          action={unavailable ? 'Back to orders' : 'Try again'}
          onAction={unavailable ? back : () => void refetch()}
        />
      </View>
    )
  }

  const items = order.items ?? []
  const info = statusInfo(order.status)
  const paid = canAcceptReject(order.status)
  const preparing = canMarkReady(order.status)
  const waiting = order.status === 'READY_FOR_PICKUP'
  const hasBar = paid || preparing || waiting
  const note300 = (order.customer_note ?? '').trim().slice(0, NOTE_MAX)
  const needsNote = reason === 'other'
  const noteMissing = needsNote && note.trim().length === 0

  const closeReject = () => {
    if (reject.isPending) return
    setRejectOpen(false)
    setTouched(false)
  }

  const submitReject = () => {
    setTouched(true)
    if (!reason || noteMissing) return
    reject.mutate(rejectPayload(reason, note))
    setRejectOpen(false)
    setReason(null)
    setNote('')
    setTouched(false)
  }

  const confirmReady = () => {
    setReadyOpen(false)
    markReady.mutate()
  }

  return (
    <View style={styles.screen}>
      {toolbar}
      <ScrollView contentContainerStyle={[styles.body, hasBar && { paddingBottom: 24 }]} showsVerticalScrollIndicator={false}>
        <Box style={{ gap: 9 }}>
          <View style={styles.row}>
            <StatusPill label={statusLabel(order.status)} tone={info.tone} />
            <Txt bold color="muted" style={{ fontSize: 13 }}>{orderRef(order.id)}</Txt>
          </View>
          <View>
            <Txt variant="small" color="muted">Your order total</Txt>
            <Money label={formatKobo(order.total_kobo)} size={32} />
          </View>
          <Txt variant="small" color="muted">Placed {formatDateTime(order.created_at)}</Txt>
        </Box>

        {!online ? (
          <Notice tone="warn" icon="offline">You’re offline. You can read this order, but accepting, rejecting and marking ready need a connection.</Notice>
        ) : paid ? (
          <Notice tone="warn" icon="info">Respond to this order. Accept or reject within 30 minutes.</Notice>
        ) : (
          <Notice tone={info.tone} icon="info">{info.note}</Notice>
        )}

        {note300 ? (
          <View style={{ gap: 8 }}>
            <Txt variant="section" accessibilityRole="header" style={styles.h2}>Note from the customer</Txt>
            <Box>
              <Txt>{note300}</Txt>
            </Box>
          </View>
        ) : null}

        <View style={{ gap: 8 }}>
          <Txt variant="section" accessibilityRole="header" style={styles.h2}>Items to prepare ({items.length})</Txt>
          <Box style={{ padding: 0 }}>
            {items.length === 0 ? (
              <View style={{ padding: 15 }}><Txt color="muted">Item details are unavailable.</Txt></View>
            ) : (
              items.map((item) => {
                const option = itemOption(item)
                return (
                  <View key={item.id} style={[styles.item, { borderBottomColor: t.line }]}>
                    {item.product_image_url ? (
                      <Image resizeMethod="resize" source={{ uri: item.product_image_url }} style={[styles.thumb, { backgroundColor: t.soft }]} accessibilityIgnoresInvertColors />
                    ) : (
                      <View style={[styles.thumb, styles.noThumb, { backgroundColor: t.soft }]}><Icon name="box" size={22} color={t.muted} /></View>
                    )}
                    <View style={{ flex: 1, gap: 2 }}>
                      <Txt bold numberOfLines={3} style={{ fontSize: 15 }}>{item.quantity} × {item.product_name}</Txt>
                      {option ? <Txt variant="small" color="muted">{option}</Txt> : null}
                    </View>
                    <Money label={formatKobo(item.subtotal_kobo)} size={15} />
                  </View>
                )
              })
            )}
            <View style={styles.totalRow}>
              <Txt bold>Order total</Txt>
              <Money label={formatKobo(order.total_kobo)} size={18} />
            </View>
          </Box>
          <Txt variant="caption" color="muted">Based on your prices. Customer delivery fees are not included.</Txt>
        </View>

        <View style={{ gap: 8 }}>
          <Txt variant="section" accessibilityRole="header" style={styles.h2}>Customer</Txt>
          <Box style={styles.customer}>
            <View style={[styles.avatar, { backgroundColor: t.faint }]}><Icon name="user" size={20} color={t.blue} /></View>
            <View style={{ flex: 1 }}>
              <Txt bold>{firstName(order.customer_name)}</Txt>
              <Txt variant="small" color="muted">Customer first name. A rider collects from your store.</Txt>
            </View>
          </Box>
        </View>

        <View style={{ gap: 8 }}>
          <Txt variant="section" accessibilityRole="header" style={styles.h2}>Order journey</Txt>
          <Box><Journey order={order} /></Box>
        </View>
      </ScrollView>

      {paid ? (
        <ActionBar inset={false}>
          <View style={styles.actions}>
            <Btn label="Reject" variant="danger" style={{ flex: 1 }} disabled={!online || isPending} onPress={() => setRejectOpen(true)} />
            <Btn label="Accept order" style={{ flex: 1 }} busy={accept.isPending} busyLabel="Accepting…" disabled={!online || isPending} onPress={() => accept.mutate()} />
          </View>
        </ActionBar>
      ) : preparing ? (
        <ActionBar inset={false}>
          <Btn label="Mark ready for pickup" icon="box" busy={markReady.isPending} busyLabel="Marking ready…" disabled={!online || isPending} onPress={() => setReadyOpen(true)} />
        </ActionBar>
      ) : waiting ? (
        <ActionBar inset={false}>
          <View style={styles.waiting}>
            <Icon name="truck" size={20} color={t.green} />
            <Txt bold color="green">Waiting for rider pickup</Txt>
          </View>
        </ActionBar>
      ) : null}

      <Panel visible={rejectOpen} title="Reject order?" onClose={closeReject}>
        <Txt color="muted" variant="small">Choose a reason. The customer will be notified and refunded.</Txt>
        <View style={{ gap: 8 }} accessibilityRole="radiogroup">
          {REJECT_REASONS.map((r) => {
            const on = reason === r.value
            return (
              <Pressable
                key={r.value}
                onPress={() => setReason(r.value)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={r.label}
                style={[styles.reason, { borderColor: on ? t.blue : t.line, backgroundColor: on ? t.faint : t.bg }]}
              >
                <View style={[styles.radio, { borderColor: on ? t.blue : t.muted }]}>{on ? <View style={[styles.radioDot, { backgroundColor: t.blue }]} /> : null}</View>
                <Txt bold style={{ fontSize: 15 }}>{r.label}</Txt>
              </Pressable>
            )
          })}
          {touched && !reason ? <Txt color="red" variant="small" accessibilityLiveRegion="polite">Choose a reason.</Txt> : null}
        </View>
        <View style={{ gap: 6 }}>
          <Txt bold variant="small">{needsNote ? 'Note (required for other)' : 'Note (optional)'}</Txt>
          <TextInput
            value={note}
            onChangeText={setNote}
            placeholder="Add context for AVDAN"
            placeholderTextColor={t.muted}
            accessibilityLabel="Reject note"
            multiline
            maxLength={REJECT_NOTE_MAX}
            textAlignVertical="top"
            style={[styles.noteInput, { color: t.ink, borderColor: touched && noteMissing ? t.red : t.line, backgroundColor: t.bg, fontFamily: designFont.regular }]}
          />
          {touched && noteMissing ? <Txt color="red" variant="small" accessibilityLiveRegion="polite">Tell us why you can’t fulfil this order.</Txt> : null}
        </View>
        <Btn label="Reject order" variant="danger" busy={reject.isPending} busyLabel="Rejecting…" disabled={!online} onPress={submitReject} />
        <Btn label="Cancel" variant="secondary" onPress={closeReject} />
      </Panel>

      <Panel visible={readyOpen} title="Mark ready for pickup?" onClose={() => setReadyOpen(false)}>
        <Txt color="muted">Confirm the items are packed. A rider will be assigned to collect this order from your store.</Txt>
        <Btn label="Yes, it’s ready" disabled={!online} onPress={confirmReady} />
        <Btn label="Not yet" variant="secondary" onPress={() => setReadyOpen(false)} />
      </Panel>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { padding: 18, gap: 16, paddingBottom: 32 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h2: { fontSize: 20, lineHeight: 25 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderBottomWidth: 1 },
  thumb: { width: 58, height: 58, borderRadius: 12 },
  noThumb: { alignItems: 'center', justifyContent: 'center' },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 15 },
  customer: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 12 },
  waiting: { minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9 },
  jRow: { flexDirection: 'row', gap: 12 },
  jRail: { alignItems: 'center', width: 24 },
  jDot: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  jLine: { width: 2, flex: 1, minHeight: 18 },
  jText: { flex: 1, paddingBottom: 16, gap: 1 },
  panelWrap: { flex: 1, justifyContent: 'flex-end' },
  panel: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingHorizontal: 18, maxHeight: '90%' },
  handle: { width: 38, height: 5, borderRadius: 12, alignSelf: 'center', marginBottom: 5 },
  panelHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  reason: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14 },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  noteInput: { minHeight: 84, borderWidth: 1, borderRadius: 14, padding: 12, fontSize: 15 },
})
