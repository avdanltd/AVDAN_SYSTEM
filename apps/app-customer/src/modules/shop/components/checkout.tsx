import { useMemo, useState } from 'react'
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  ActionBar,
  Bubble,
  Box,
  Btn,
  Divider,
  EmptyBlock,
  Field,
  LinkBtn,
  Money,
  Notice,
  ShimmerBlock,
  Toolbar,
  Txt,
  formatKobo,
  useDesign,
} from '@avdan/mobile'

import { cartProblems } from '../lib/cart-check'
import { useCheckout, useDeliveryQuotes, useProductsByIds } from '../hooks/use-checkout'
import type { BatchOrder } from '../services/checkout.service'
import { groupByVendor, lineKey, useCartStore } from '../store/cart.store'
import type { DeliveryAddress } from '../types'
import { CheckoutAddressEditor, EMPTY_DELIVERY, deliveryProblems, type DeliveryDetails } from './checkout-address'
import { PaymentStatus } from './payment-status'

const EDGE = 18

function Heading({ children }: { children: string }) {
  return <Txt variant="title" accessibilityRole="header">{children}</Txt>
}

function CostRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={styles.costRow}>
      <Txt color={bold ? 'ink' : 'muted'} bold={bold} variant="small">{label}</Txt>
      <Txt bold variant="small">{value}</Txt>
    </View>
  )
}

function toApiAddress(d: DeliveryDetails, notes: string): DeliveryAddress | null {
  if (!d.coords) return null
  return {
    street: d.address.street.trim(),
    city: d.address.city.trim(),
    state: d.address.state,
    lga: d.address.lga,
    landmark: d.address.landmark.trim() || null,
    country: 'Nigeria',
    notes: notes.trim() || null,
    phone: d.phone.trim(),
    lat: d.coords.lat,
    lng: d.coords.lng,
  }
}

/** Orders that exist but are unpaid: confirm the real total (or retry a payment that never opened). */
function PlacedOrders({ orders, changed, busy, onPay }: { orders: BatchOrder[]; changed: boolean; busy: boolean; onPay: () => void }) {
  const total = orders.reduce((n, o) => n + o.total_kobo + o.delivery_fee_kobo, 0)
  return (
    <>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Notice tone={changed ? 'warn' : 'info'} icon="info">
          {changed
            ? `The total is now ${formatKobo(total)}. Check it before you pay.`
            : 'Your orders are saved. Pay to confirm them.'}
        </Notice>
        {orders.map((o) => (
          <Box key={o.id} style={{ gap: 8 }}>
            <Txt bold numberOfLines={1}>{o.vendor_name ?? 'Store'}</Txt>
            <CostRow label="Items" value={formatKobo(o.total_kobo)} />
            <CostRow label="Delivery" value={formatKobo(o.delivery_fee_kobo)} />
            <Divider />
            <CostRow label="Order total" value={formatKobo(o.total_kobo + o.delivery_fee_kobo)} bold />
          </Box>
        ))}
      </ScrollView>
      <ActionBar inset={false}>
        <View style={{ gap: 12 }}>
          <View style={styles.totalRow}>
            <Txt bold>Total</Txt>
            <Money label={formatKobo(total)} size={22} />
          </View>
          <Btn label={`Pay ${formatKobo(total)}`} icon="lock" busy={busy} busyLabel="Opening Paystack…" onPress={onPay} />
        </View>
      </ActionBar>
    </>
  )
}

export function Checkout() {
  const { t } = useDesign()
  const router = useRouter()
  const lines = useCartStore((s) => s.lines)
  const checkout = useCheckout()

  const groups = useMemo(() => groupByVendor(lines), [lines])
  const [details, setDetails] = useState<DeliveryDetails>(EMPTY_DELIVERY)
  const [notes, setNotes] = useState('')
  const [sellerNote, setSellerNote] = useState('')
  const [editing, setEditing] = useState(false)
  const [totalChanged, setTotalChanged] = useState(false)

  const complete = Object.keys(deliveryProblems(details)).length === 0
  const coords = complete ? details.coords : null
  const quotes = useDeliveryQuotes(groups, coords)

  const productIds = useMemo(() => [...new Set(lines.map((l) => l.productId))], [lines])
  const { data: freshData } = useProductsByIds(productIds)
  const fresh = useMemo(() => (freshData ? new Map(freshData.items.map((p) => [p.id, p])) : null), [freshData])
  const problems = useMemo(() => cartProblems(groups, fresh), [groups, fresh])

  const { phase, orders } = checkout

  if (phase !== 'idle' && phase !== 'creating') {
    return (
      <View style={[styles.flex, { backgroundColor: t.bg }]}>
        <PaymentStatus
          phase={phase}
          reference={checkout.reference}
          orders={orders}
          paidOrderIds={checkout.paidOrderIds}
          onRecheck={() => void checkout.recheck()}
          onPayAgain={() => void checkout.pay(orders)}
          onBackToCheckout={checkout.backToForm}
          onViewOrders={() => router.replace(orders.length === 1 ? `/orders/${orders[0].id}` : '/orders')}
          onContinueShopping={() => router.replace('/')}
        />
      </View>
    )
  }

  if (orders.length > 0) {
    return (
      <View style={[styles.flex, { backgroundColor: t.bg }]}>
        <Toolbar title="Checkout" onBack={() => router.back()} />
        <PlacedOrders orders={orders} changed={totalChanged} busy={checkout.isBusy} onPay={() => void checkout.pay(orders)} />
      </View>
    )
  }

  if (editing) {
    return (
      <View style={[styles.flex, { backgroundColor: t.bg }]}>
        <CheckoutAddressEditor
          initial={details}
          onBack={() => setEditing(false)}
          onSave={(d) => {
            setDetails(d)
            setEditing(false)
          }}
        />
      </View>
    )
  }

  if (groups.length === 0) {
    return (
      <View style={[styles.flex, { backgroundColor: t.bg }]}>
        <Toolbar title="Checkout" onBack={() => router.back()} />
        <View style={styles.centered}>
          <EmptyBlock icon="cart" title="Nothing to check out" text="Your cart is empty." action="Browse products" onAction={() => router.navigate('/')} />
        </View>
      </View>
    )
  }

  const quoteFor = (i: number) => quotes[i]
  const allQuoted = complete && quotes.length === groups.length && quotes.every((q) => q.data)
  const anyQuoting = complete && quotes.some((q) => q.isFetching && !q.data)
  const quoteFailed = complete && quotes.some((q) => q.isError && !q.data)
  const itemsKobo = groups.reduce((n, g) => n + g.subtotalKobo, 0)
  const deliveryKobo = allQuoted ? quotes.reduce((n, q) => n + (q.data?.fee_kobo ?? 0), 0) : null
  const totalKobo = deliveryKobo === null ? null : itemsKobo + deliveryKobo

  const minProblems = groups.flatMap((g, i) => {
    const min = quotes[i]?.data?.min_order_kobo ?? 0
    return min > 0 && g.subtotalKobo < min
      ? [`${g.vendorName} requires a ${formatKobo(min)} minimum. Add ${formatKobo(min - g.subtotalKobo)} more.`]
      : []
  })
  const blockers = [...problems, ...minProblems]

  const address = toApiAddress(details, notes)

  const pay = async () => {
    if (!address || totalKobo === null) return
    const created = await checkout.place(groups, address, sellerNote)
    if (!created) return
    const actual = created.reduce((n, o) => n + o.total_kobo + o.delivery_fee_kobo, 0)
    // Never charge a total the customer did not see: hold for a fresh confirmation if it moved.
    if (actual !== totalKobo) {
      setTotalChanged(true)
      return
    }
    await checkout.pay(created)
  }

  const action = !complete
    ? { label: 'Choose address', run: () => setEditing(true), busy: false, icon: undefined }
    : blockers.length > 0
      ? { label: 'Review cart', run: () => router.navigate('/cart'), busy: false, icon: undefined }
      : quoteFailed
        ? { label: 'Try again', run: () => quotes.forEach((q) => void q.refetch()), busy: false, icon: 'refresh' as const }
        : anyQuoting || totalKobo === null
          ? { label: 'Calculating delivery…', run: undefined, busy: true, icon: undefined }
          : { label: 'Pay with Paystack', run: () => void pay(), busy: checkout.isBusy, icon: 'lock' as const }

  return (
    <KeyboardAvoidingView style={[styles.flex, { backgroundColor: t.bg }]} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Toolbar title="Checkout" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {blockers.length > 0 ? <Notice tone="danger" icon="info">{blockers.join(' ')}</Notice> : null}
        {!complete && !blockers.length ? <Notice tone="danger" icon="pin">Choose a delivery address to see fees.</Notice> : null}
        {quoteFailed ? <Notice tone="danger" icon="offline">We could not work out delivery just now. Check your connection and try again.</Notice> : null}

        <Heading>Delivery address</Heading>
        {complete ? (
          <View style={styles.shipTo}>
            <Bubble icon="pin" />
            <View style={{ flex: 1, gap: 2 }}>
              <Txt variant="small">
                {[details.address.street, details.address.city, details.address.lga, details.address.state].filter(Boolean).join(', ')}
              </Txt>
              {details.address.landmark ? <Txt variant="caption" color="muted">{details.address.landmark}</Txt> : null}
              <Txt variant="caption" color="muted">{details.phone}</Txt>
            </View>
            <LinkBtn label="Change" onPress={() => setEditing(true)} />
          </View>
        ) : (
          <Btn variant="secondary" icon="pin" label="Add delivery address" onPress={() => setEditing(true)} />
        )}
        <Divider />

        <Heading>Order summary</Heading>
        {groups.map((g, i) => {
          const q = quoteFor(i)?.data
          const quoting = complete && !q && !quoteFor(i)?.isError
          return (
            <Box key={g.vendorId} style={{ gap: 10 }}>
              <Txt bold variant="small" numberOfLines={1}>{g.vendorName}</Txt>
              <Divider />
              {g.lines.map((l) => (
                <View key={lineKey(l)} style={styles.costRow}>
                  <Txt variant="small" numberOfLines={2} style={{ flex: 1 }}>
                    {`${l.quantity} × ${l.name}${l.size || l.color ? ` (${[l.size, l.color].filter(Boolean).join(', ')})` : ''}`}
                  </Txt>
                  <Txt variant="small" bold>{formatKobo(l.priceKobo * l.quantity)}</Txt>
                </View>
              ))}
              <View style={styles.costRow}>
                <Txt variant="small" color="muted">Delivery</Txt>
                {quoting ? (
                  <ShimmerBlock height={14} width={70} />
                ) : (
                  <Txt variant="small" bold>{q ? formatKobo(q.fee_kobo) : complete ? 'Unavailable' : 'Add an address'}</Txt>
                )}
              </View>
              {q && q.special_fee_kobo > 0 ? (
                <Txt variant="caption" color="muted">{`Includes ${formatKobo(q.special_fee_kobo)} special delivery charge for bulky items.`}</Txt>
              ) : null}
              {q && q.discount_kobo > 0 ? (
                <Txt variant="caption" color="green" bold>
                  {`${q.promo_label ?? 'Delivery discount'}: ${q.promo_percent}% off the delivery fee (regular ${formatKobo(q.regular_fee_kobo)}). You save ${formatKobo(q.discount_kobo)}.`}
                </Txt>
              ) : null}
            </Box>
          )
        })}

        <Field
          label="Order notes (optional)"
          placeholder="Gate code, landmark, who to call…"
          value={notes}
          onChangeText={setNotes}
          maxLength={300}
          multiline
          style={{ minHeight: 60, textAlignVertical: 'top' }}
        />

        <Field
          label="Note to the seller (optional)"
          placeholder="Anything the seller should know, like a preferred colour…"
          value={sellerNote}
          onChangeText={setSellerNote}
          maxLength={300}
          multiline
          style={{ minHeight: 60, textAlignVertical: 'top' }}
        />

        <View style={{ gap: 8 }}>
          <CostRow label="Items" value={formatKobo(itemsKobo)} />
          <CostRow label={groups.length > 1 ? `Delivery across ${groups.length} stores` : 'Delivery'} value={deliveryKobo === null ? 'Add an address' : formatKobo(deliveryKobo)} />
        </View>
        {groups.length > 1 ? (
          <Notice tone="info" icon="truck">{`One payment covers ${groups.length} orders. Each store delivers separately.`}</Notice>
        ) : null}
        <Notice icon="shield">Your payment is held safely by AVDAN and only released to the seller after your order is delivered and checked.</Notice>
        <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>
          Payment opens in your device&apos;s secure browser. Card details are handled by Paystack and never seen by AVDAN.
        </Txt>
      </ScrollView>

      <ActionBar inset={false}>
        <View style={{ gap: 12 }}>
          <View style={styles.totalRow}>
            <Txt bold>{totalKobo === null ? 'Subtotal' : 'Total'}</Txt>
            <Money label={formatKobo(totalKobo ?? itemsKobo)} size={22} />
          </View>
          <Btn
            label={action.label}
            icon={action.icon}
            busy={action.busy}
            busyLabel={checkout.phase === 'creating' ? 'Placing your order…' : action.label}
            disabled={!action.run}
            onPress={action.run}
          />
        </View>
      </ActionBar>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', paddingHorizontal: EDGE },
  content: { paddingHorizontal: EDGE, paddingTop: 6, paddingBottom: 24, gap: 14 },
  costRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  totalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  shipTo: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
})
