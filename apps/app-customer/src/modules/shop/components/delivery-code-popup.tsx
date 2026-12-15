import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Blink, Btn, Icon, Sheet, Txt, designFont, useAlertChime, useDesign } from '@avdan/mobile'

import { usePendingDeliveryCodes } from '../hooks/use-shop'

// Orders whose code has already been flashed this app session. In memory on purpose: a code that is
// still pending shows again the next time the app opens.
const flashed = new Set<string>()

/**
 * Shows the delivery code the moment a rider sets off, wherever the customer is in the app. "Got it"
 * shrinks it to a blinking chip above the tab bar that stays until the order is delivered (the API
 * then stops listing the code), so it is never buried under Orders.
 */
export function DeliveryCodePopup() {
  const { t, isDark } = useDesign()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { data } = usePendingDeliveryCodes()
  const codes = data ?? []
  // `flashed` is a plain set, so a counter makes dismissing re-render. A code never shown before
  // opens the sheet by itself; tapping the chip opens it again.
  const [reopened, setReopened] = useState(false)
  const [, setVersion] = useState(0)
  const expanded = codes.length > 0 && (reopened || codes.some((c) => !flashed.has(c.order_id)))
  // The code is what the rider needs at the door: chime (and vibrate) while it is on screen.
  useAlertChime({ active: expanded, storageKey: 'avdan_customer_code_sound' })

  if (codes.length === 0) return null

  const dismiss = () => {
    codes.forEach((c) => flashed.add(c.order_id))
    setReopened(false)
    setVersion((v) => v + 1)
  }

  return (
    <>
      {!expanded ? (
        <View pointerEvents="box-none" style={[styles.chipWrap, { bottom: 58 + insets.bottom + 12 }]}>
          <Blink>
            <Pressable
              onPress={() => setReopened(true)}
              accessibilityRole="button"
              accessibilityLabel="Show your delivery code"
              style={[styles.chip, { backgroundColor: t.primary }]}
            >
              <Icon name="lock" size={16} color="#ffffff" />
              <Txt bold variant="small" color="white">
                {codes.length === 1 ? `Delivery code: ${codes[0]?.delivery_code}` : `${codes.length} delivery codes`}
              </Txt>
            </Pressable>
          </Blink>
        </View>
      ) : null}

      <Sheet visible={expanded} title="Your rider is on the way" onClose={dismiss}>
        <Txt color="muted">Give the rider this code only once you have received your order.</Txt>
        {codes.map((c) => (
          <Pressable
            key={c.order_id}
            accessibilityRole="button"
            accessibilityLabel={`Delivery code ${c.delivery_code.split('').join(' ')}${c.vendor_name ? ` from ${c.vendor_name}` : ''}. View order`}
            onPress={() => {
              dismiss()
              router.push(`/orders/${c.order_id}`)
            }}
            style={[styles.codeBox, { backgroundColor: t.faint }]}
          >
            {c.vendor_name ? <Txt variant="small" color="muted">From {c.vendor_name}</Txt> : null}
            <Txt style={{ fontSize: 44, lineHeight: 52, letterSpacing: 10, color: isDark ? t.ink : t.blue, fontFamily: designFont.bold }}>
              {c.delivery_code}
            </Txt>
            <Txt bold variant="small" color="blue">View order</Txt>
          </Pressable>
        ))}
        <Btn label="Got it" onPress={dismiss} />
      </Sheet>
    </>
  )
}

const styles = StyleSheet.create({
  chipWrap: { position: 'absolute', right: 18, left: 18, alignItems: 'flex-end' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 999, paddingHorizontal: 16, minHeight: 44, elevation: 6 },
  codeBox: { width: '100%', borderRadius: 18, padding: 16, alignItems: 'center', gap: 2, minHeight: 48 },
})
