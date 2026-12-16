import { useCallback } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Btn, Icon, Sheet, Txt, useDesign, usePushOptIn } from '@avdan/mobile'

import { useRoutineCheck } from '@/modules/vendor/hooks/use-vendor'

/**
 * "Never miss an order": our own explanation first, the OS permission prompt only after the
 * vendor taps Enable. "Not now" (or the X) hides it for a week and never triggers the OS prompt.
 * Also routes a tapped push to its order. Mount once, for an active store, from the main layout.
 */
export function PushPrompt() {
  const { t } = useDesign()
  const openOrder = useCallback((id: string) => {
    router.push({ pathname: '/orders/[id]', params: { id } })
  }, [])
  const { shouldAsk, enable, dismiss } = usePushOptIn({ onOpenOrder: openOrder })
  // The daily check is its own modal and comes first; never stack the two.
  const { data: check } = useRoutineCheck()
  const visible = shouldAsk && !!check && !check.due

  return (
    <Sheet visible={visible} title="Never miss an order" onClose={dismiss}>
      <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
        <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: t.faint, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="bell" size={22} color={t.blue} />
        </View>
        <Txt color="muted" style={{ flex: 1 }}>
          Allow notifications for paid orders and rejected products. You can change this later in phone settings.
        </Txt>
      </View>
      <View style={{ gap: 8 }}>
        <Btn label="Enable notifications" onPress={() => void enable()} />
        <Btn label="Not now" variant="secondary" onPress={dismiss} />
      </View>
    </Sheet>
  )
}
