import { useCallback } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Btn, Notice, Sheet, Txt, usePushOptIn } from '@avdan/mobile'

/**
 * Explains pickup alerts before the OS asks. "Not now" hides it for a week and never triggers the
 * system prompt. Also opens the order behind a tapped push. Mount once, from the main layout.
 */
export function PushPrompt() {
  const openOrder = useCallback((id: string) => {
    router.push({ pathname: '/orders/[id]', params: { id } })
  }, [])
  const { shouldAsk, enable, dismiss } = usePushOptIn({ onOpenOrder: openOrder })

  return (
    <Sheet visible={shouldAsk} title="Get pickup alerts" onClose={dismiss}>
      <Txt color="muted">Allow notifications to receive pickup assignments and delivery updates when the app is not open.</Txt>
      <Notice tone="info" icon="info">Notifications depend on your device settings.</Notice>
      <View style={{ gap: 8 }}>
        <Btn label="Allow notifications" onPress={() => void enable()} />
        <Btn label="Not now" variant="secondary" onPress={dismiss} />
      </View>
    </Sheet>
  )
}
