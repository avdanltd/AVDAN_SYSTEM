import { Linking, ScrollView, View } from 'react-native'
import { CONTACT_EMAILS } from '@avdan/types'
import { ActionBar, Box, Btn, Divider, EmptyBlock, LinkBtn, Money, Toolbar, Txt, formatKobo, type IconName } from '@avdan/mobile'

import type { PaymentPhase } from '../hooks/use-checkout'
import type { BatchOrder } from '../services/checkout.service'

type ShownPhase = Exclude<PaymentPhase, 'idle' | 'creating'>

const COPY: Record<ShownPhase, { icon: IconName; title: string; text: string; tone?: 'danger' }> = {
  opening: {
    icon: 'lock',
    title: 'Opening Paystack…',
    text: "Finish payment in the secure browser. You'll return here afterwards.",
  },
  returned: {
    icon: 'refresh',
    title: 'Checking payment…',
    text: "We're confirming your payment with Paystack. Please keep this screen open.",
  },
  pending: {
    icon: 'clock',
    title: 'Payment pending',
    text: "We're waiting for confirmation. If you've been debited, don't pay again.",
  },
  success: {
    icon: 'check',
    title: 'Payment confirmed',
    text: 'Your orders are ready to track. Each store delivers separately.',
  },
  failed: {
    icon: 'x',
    title: 'Payment failed',
    text: "We couldn't confirm your payment. Check the payment status before trying again. Your order is saved and nothing is lost.",
    tone: 'danger',
  },
  cancelled: {
    icon: 'card',
    title: 'Payment cancelled',
    text: 'You left Paystack before finishing. Your order is saved. You can pay again now or later from Orders.',
  },
}

/** The Payment screen: one state per phase of the Paystack round trip, always with a way forward. */
export function PaymentStatus({
  phase,
  reference,
  orders,
  paidOrderIds,
  onRecheck,
  onPayAgain,
  onBackToCheckout,
  onViewOrders,
  onContinueShopping,
}: {
  phase: ShownPhase
  reference: string | null
  orders: BatchOrder[]
  paidOrderIds: string[]
  onRecheck: () => void
  onPayAgain: () => void
  onBackToCheckout: () => void
  onViewOrders: () => void
  onContinueShopping: () => void
}) {
  const copy = COPY[phase]
  const total = orders.reduce((n, o) => n + o.total_kobo + o.delivery_fee_kobo, 0)
  const paid = phase === 'success' ? orders.filter((o) => paidOrderIds.length === 0 || paidOrderIds.includes(o.id)) : []
  const help = () => void Linking.openURL(`mailto:${CONTACT_EMAILS.customer}`)

  return (
    <View style={{ flex: 1 }}>
      <Toolbar title="Payment" />
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 18, gap: 16 }}>
        <EmptyBlock icon={copy.icon} title={copy.title} text={copy.text} tone={copy.tone} />
        <Box style={{ gap: 10 }}>
          {reference ? (
            <View style={{ gap: 2 }}>
              <Txt variant="caption" color="muted">Payment reference</Txt>
              <Txt selectable bold variant="small">{reference}</Txt>
            </View>
          ) : null}
          {paid.map((o) => (
            <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <Txt variant="small" color="muted" numberOfLines={1} style={{ flex: 1 }}>{o.vendor_name ?? 'Store'}</Txt>
              <Money label={formatKobo(o.total_kobo + o.delivery_fee_kobo)} size={15} />
            </View>
          ))}
          <Divider />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt bold>Total</Txt>
            <Money label={formatKobo(total)} size={20} />
          </View>
        </Box>
      </ScrollView>
      <ActionBar inset={false}>
        <View style={{ gap: 10 }}>
          {phase === 'opening' ? <Btn label="Opening Paystack…" busy busyLabel="Opening Paystack…" /> : null}
          {phase === 'returned' ? <Btn label="Checking payment…" busy busyLabel="Checking payment…" /> : null}
          {phase === 'pending' ? <Btn label="Check status" icon="refresh" onPress={onRecheck} /> : null}
          {phase === 'failed' ? (
            <>
              <Btn label="Check payment status" icon="refresh" onPress={onRecheck} />
              <Btn label="Pay again" variant="secondary" onPress={onPayAgain} />
            </>
          ) : null}
          {phase === 'cancelled' ? <Btn label="Back to checkout" onPress={onBackToCheckout} /> : null}
          {phase === 'success' ? <Btn label="View my orders" onPress={onViewOrders} /> : null}
          <View style={{ alignItems: 'center' }}>
            {phase === 'success' ? (
              <LinkBtn label="Continue shopping" onPress={onContinueShopping} />
            ) : phase === 'opening' ? (
              reference ? <LinkBtn label="Check payment status" onPress={onRecheck} /> : null
            ) : phase === 'returned' ? null : (
              <LinkBtn label="Get help" onPress={help} />
            )}
          </View>
        </View>
      </ActionBar>
    </View>
  )
}
