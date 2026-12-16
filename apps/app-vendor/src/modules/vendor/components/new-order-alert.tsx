import { useEffect } from 'react'
import { Pressable } from 'react-native'
import { useRouter } from 'expo-router'
import { Volume2, VolumeX, Bell } from 'lucide-react-native'
import { StatusBanner, useAlertChime, useDesign } from '@avdan/mobile'

import { useAttention } from '../hooks/use-vendor'
import { useAlertSound } from '../hooks/use-alert-sound'

/**
 * The one place the new-order chime is driven. Mount it ONCE (the main layout does): while paid
 * orders are waiting it chimes and vibrates now and every few seconds, only while the app is
 * open on screen. Push notifications cover a locked or backgrounded phone. It stops when the
 * orders are handled (count reaches 0) or the vendor mutes it.
 */
export function NewOrderChime() {
  const { data } = useAttention()
  const soundOn = useAlertSound((s) => s.on)
  const hydrate = useAlertSound((s) => s.hydrate)
  useEffect(() => hydrate(), [hydrate])
  // The shared hook keeps its own on/off flag from its storage key; the real preference lives in
  // `useAlertSound`, so the hook gets a key nothing ever writes (always on) and `active` carries
  // the preference.
  useAlertChime({ active: (data?.orders ?? 0) > 0 && soundOn, storageKey: 'avdan_vendor_chime_gate' })
  return null
}

/**
 * "2 new orders need your response". Red card on Home, one slim line elsewhere. Tapping it opens
 * Orders; the speaker toggles the chime. Renders nothing when no paid order is waiting.
 */
export function NewOrderAlert({ compact = false, inset = false }: { compact?: boolean; inset?: boolean }) {
  const router = useRouter()
  const { t } = useDesign()
  const { data } = useAttention()
  const soundOn = useAlertSound((s) => s.on)
  const toggle = useAlertSound((s) => s.toggle)
  const count = data?.orders ?? 0
  if (count <= 0) return null

  const title = `${count} new ${count === 1 ? 'order needs' : 'orders need'} your response`
  return (
    <StatusBanner
      tone="danger"
      compact={compact}
      inset={inset}
      title={title}
      text="Respond within 30 minutes."
      action="Review new orders"
      onAction={() => router.push('/orders')}
      onPress={compact ? () => router.push('/orders') : undefined}
      accessibilityLabel={`${title}. Open orders.`}
      leading={<Bell size={20} color={t.red} />}
      trailing={
        <Pressable
          onPress={toggle}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={soundOn ? 'Mute the new order sound' : 'Turn the new order sound on'}
          style={{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: -6 }}
        >
          {soundOn ? <Volume2 size={19} color={t.red} /> : <VolumeX size={19} color={t.red} />}
        </Pressable>
      }
    />
  )
}
