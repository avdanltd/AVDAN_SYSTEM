import { useMemo } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { Icon, Money, Pill, Txt, formatKobo, formatRelative, orderRef, useDesign, useMinuteTick } from '@avdan/mobile'

import { statusLabel, statusTone } from '@/constants/status'
import { addressLine, revealsAddress, toneIcon } from '../lib/order-view'
import type { RiderOrder } from '../types'

/** One assigned order: status, the rider's fee, where the current leg ends, and who it is for. */
export function OrderCard({ order, onPress }: { order: RiderOrder; onPress: () => void }) {
  const { t } = useDesign()
  const tick = useMinuteTick()
  // tick is a dependency on purpose: it is what makes the age move while the order is unchanged.
  const age = useMemo(() => formatRelative(order.updated_at), [order.updated_at, tick])
  const customerLeg = revealsAddress(order)
  const destination = customerLeg ? addressLine(order.delivery_address) : (order.hub_name ?? 'Drop-off hub')
  const label = statusLabel(order.status)
  const fee = formatKobo(order.delivery_fee_kobo)
  const count = `${order.items.length} ${order.items.length === 1 ? 'item' : 'items'}`
  const who = [orderRef(order.id), order.customer_name].filter(Boolean).join(' · ')
  const tone = statusTone(order.status)
  const icon = toneIcon(tone)

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Order ${who}, ${label}. ${customerLeg ? 'Customer destination' : 'Drop-off hub'} ${destination}. Delivery fee ${fee.replace(/₦/g, 'Naira ')}. ${count}. Opens order detail.`}
      style={({ pressed }) => [styles.card, { borderColor: t.line, backgroundColor: t.bg, opacity: pressed ? 0.75 : 1 }]}
    >
      <View style={styles.top}>
        <Pill label={label} tone={tone} icon={icon} />
        <View style={styles.fee}>
          <Txt variant="caption" color="muted">Delivery fee</Txt>
          <Money label={fee} size={20} />
        </View>
      </View>

      <View style={styles.row}>
        <View style={[styles.tile, { backgroundColor: t.faint }]}>
          <Icon name={customerLeg ? 'pin' : 'branch'} size={19} color={t.blue} />
        </View>
        <View style={{ flex: 1 }}>
          <Txt variant="caption" color="muted">{customerLeg ? 'Customer destination' : 'Drop-off hub'}</Txt>
          <Txt bold numberOfLines={2} style={{ fontSize: 14.5 }}>{destination}</Txt>
        </View>
      </View>

      <View style={[styles.foot, { borderTopColor: t.line }]}>
        <View style={{ flex: 1 }}>
          <Txt bold numberOfLines={1} style={{ fontSize: 13 }}>{who}</Txt>
          <Txt variant="caption" color="blue">{`${count} · ${age}`}</Txt>
        </View>
        <Icon name="right" size={18} color={t.muted} />
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 17, padding: 14, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  fee: { alignItems: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tile: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, paddingTop: 10 },
})
