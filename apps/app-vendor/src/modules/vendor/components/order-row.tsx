import { useMemo } from 'react'
import { Image, Pressable, StyleSheet, View } from 'react-native'
import { Icon, Money, StatusPill, Txt, formatKobo, formatRelative, orderRef, useDesign } from '@avdan/mobile'

import { statusLabel } from '@/constants/status'
import { useMinuteTick } from '../hooks/use-minute-tick'
import { itemOption, statusInfo } from '../lib/orders'
import type { VendorOrder } from '../types'

/**
 * One order in a queue or on the home screen. Vendor prices only; the customer is not named here
 * at all (the first name appears on the order detail).
 */
export function OrderRow({ order, onPress }: { order: VendorOrder; onPress: () => void }) {
  const { t } = useDesign()
  const tick = useMinuteTick()
  // tick is a dependency on purpose: it is what makes the age move while the order is unchanged.
  const age = useMemo(() => formatRelative(order.created_at), [order.created_at, tick])
  const first = order.items[0]
  const more = order.items.length - 1
  const option = first ? itemOption(first) : null
  const sub = [more > 0 ? `+ ${more} more ${more === 1 ? 'item' : 'items'}` : `${order.items.length} ${order.items.length === 1 ? 'item' : 'items'}`, option]
    .filter(Boolean)
    .join(' · ')
  const label = statusLabel(order.status)
  const ref = orderRef(order.id)

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Order ${ref}, ${label}. ${first?.product_name ?? 'No items'}, ${sub}. You receive ${formatKobo(order.total_kobo).replace(/₦/g, 'Naira ')}. Opens order details.`}
      style={({ pressed }) => [styles.card, { borderColor: t.line, backgroundColor: t.bg, opacity: pressed ? 0.75 : 1 }]}
    >
      <View style={styles.top}>
        <Txt bold color="muted" style={styles.ref}>{ref}</Txt>
        <StatusPill label={label} tone={statusInfo(order.status).tone} />
      </View>

      <View style={styles.mid}>
        {first?.product_image_url ? (
          <Image resizeMethod="resize" source={{ uri: first.product_image_url }} style={[styles.thumb, { backgroundColor: t.soft }]} accessibilityIgnoresInvertColors />
        ) : (
          <View style={[styles.thumb, styles.noThumb, { backgroundColor: t.soft }]}>
            <Icon name="box" size={24} color={t.muted} />
          </View>
        )}
        <View style={styles.text}>
          <Txt bold numberOfLines={2} style={styles.name}>{first?.product_name ?? 'Order'}</Txt>
          <Txt variant="small" color="muted" numberOfLines={1}>{sub}</Txt>
        </View>
        <Icon name="right" size={18} color={t.muted} />
      </View>

      <View style={[styles.foot, { borderTopColor: t.line }]}>
        <View>
          <Txt variant="small" color="muted">You receive</Txt>
          <Money label={formatKobo(order.total_kobo)} size={19} />
        </View>
        <Txt variant="small" color="muted">{age}</Txt>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 17, padding: 13, gap: 11 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  ref: { fontSize: 13, letterSpacing: 0 },
  mid: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 58, height: 58, borderRadius: 12 },
  noThumb: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, gap: 2 },
  name: { fontSize: 16, lineHeight: 21 },
  foot: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', borderTopWidth: 1, paddingTop: 10 },
})
