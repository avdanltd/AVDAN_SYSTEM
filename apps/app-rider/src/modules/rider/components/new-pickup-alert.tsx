import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon, SquareBtn, Txt, useAlertChime, useDesign } from '@avdan/mobile'

import { useRiderOrders } from '../hooks/use-rider-orders'

/**
 * "New pickup · n": orders assigned but not yet collected, either at the vendor (READY_FOR_PICKUP)
 * or cleared by the hub for the last leg (QA_PASSED). Dismissing hides those assignments only; a
 * new one, or the same order coming back from the hub, alerts again. Mounted once, by the layout,
 * above the screens.
 */
export function NewPickupAlert() {
  const router = useRouter()
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const { data } = useRiderOrders()
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set())

  const waiting = (data ?? [])
    .filter((o) => o.status === 'READY_FOR_PICKUP' || o.status === 'QA_PASSED')
    .filter((o) => !dismissed.has(`${o.id}:${o.status}`))
  const count = waiting.length
  const { soundOn, toggle } = useAlertChime({ active: count > 0, storageKey: 'avdan_rider_pickup_sound' })
  if (count === 0) return null

  return (
    // The screen below pads itself for the status bar; the negative margin lets this banner sit in
    // that padding so the gap is not doubled.
    <View
      style={[
        styles.wrap,
        { backgroundColor: t.redbg, borderBottomColor: t.red, paddingTop: insets.top + 4, marginBottom: -insets.top },
      ]}
    >
      <Pressable
        onPress={() => router.push(`/orders/${waiting[0].id}`)}
        accessibilityRole="button"
        accessibilityLabel={`${count} new ${count === 1 ? 'pickup' : 'pickups'}. Open pickup details.`}
        style={styles.main}
      >
        <Icon name="bell" size={20} color={t.red} />
        <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
          <Txt bold color="red" style={{ fontSize: 14 }}>{`New pickup · ${count}`}</Txt>
          <Txt variant="caption" color="red">Open pickup details</Txt>
        </View>
      </Pressable>
      <SquareBtn
        icon={soundOn ? 'sound' : 'mute'}
        label={soundOn ? 'Mute the pickup alert' : 'Unmute the pickup alert'}
        color={t.red}
        size={20}
        onPress={toggle}
      />
      <SquareBtn
        icon="x"
        label="Dismiss this pickup alert"
        color={t.red}
        size={20}
        onPress={() => setDismissed((prev) => new Set([...prev, ...waiting.map((o) => `${o.id}:${o.status}`)]))}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { zIndex: 1, flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, paddingBottom: 4, borderBottomWidth: 1 },
  main: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 11 },
})
