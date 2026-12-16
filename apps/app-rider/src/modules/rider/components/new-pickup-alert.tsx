import { createContext, useContext, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon, SquareBtn, Txt, useAlertChime, useDesign } from '@avdan/mobile'

import { useRiderOrders } from '../hooks/use-rider-orders'

interface PickupAlert {
  count: number
  firstId: string | undefined
  soundOn: boolean
  toggle: () => void
  dismiss: () => void
}

const PickupAlertContext = createContext<PickupAlert | null>(null)

/**
 * Orders assigned but not yet collected, either at the vendor (READY_FOR_PICKUP) or cleared by the
 * hub for the last leg (QA_PASSED). Dismissing hides those assignments only; a new one, or the same
 * order coming back from the hub, alerts again. Mounted once, by the layout, so there is one chime
 * and one dismissed list however many screens show the banner.
 */
export function PickupAlertProvider({ children }: { children: ReactNode }) {
  const { data } = useRiderOrders()
  const [dismissed, setDismissed] = useState<ReadonlySet<string>>(new Set())

  const waiting = (data ?? [])
    .filter((o) => o.status === 'READY_FOR_PICKUP' || o.status === 'QA_PASSED')
    .filter((o) => !dismissed.has(`${o.id}:${o.status}`))
  const count = waiting.length
  const { soundOn, toggle } = useAlertChime({ active: count > 0, storageKey: 'avdan_rider_pickup_sound' })
  const dismiss = () => setDismissed((prev) => new Set([...prev, ...waiting.map((o) => `${o.id}:${o.status}`)]))

  return (
    <PickupAlertContext.Provider value={{ count, firstId: waiting[0]?.id, soundOn, toggle, dismiss }}>
      {children}
    </PickupAlertContext.Provider>
  )
}

/** "New pickup · n", drawn under a screen's header. */
export function NewPickupAlert() {
  const router = useRouter()
  const { t } = useDesign()
  const alert = useContext(PickupAlertContext)
  if (!alert || alert.count === 0) return null
  const { count, firstId, soundOn, toggle, dismiss } = alert

  return (
    <View style={[styles.wrap, { backgroundColor: t.redbg, borderBottomColor: t.red }]}>
      <Pressable
        onPress={() => router.push(`/orders/${firstId}`)}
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
      <SquareBtn icon="x" label="Dismiss this pickup alert" color={t.red} size={20} onPress={dismiss} />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 6, paddingVertical: 4, borderBottomWidth: 1 },
  main: { flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 11 },
})
