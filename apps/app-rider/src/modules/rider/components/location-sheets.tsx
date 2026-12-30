import { Linking, View } from 'react-native'
import { Btn, Sheet, Txt } from '@avdan/mobile'

import type { LocationSheet } from '../hooks/use-go-online'

const COPY = {
  explain: {
    title: 'AVDAN collects your location',
    text: 'AVDAN Rider collects your location while you are online, including when the app is closed or not on screen, so we can send you nearby orders and let customers follow their delivery. It stops as soon as you go offline. Your location is shared only with AVDAN dispatch and the customer of your active order, and is never sold or used for ads. On the next screens your phone will ask for permission: please choose “While using the app” and then allow location “All the time” so deliveries keep updating.',
    action: 'I agree, continue',
  },
  denied: {
    title: 'Location access needed',
    text: 'Please allow location access to go online. We only share your position while you are online.',
    action: 'Open settings',
  },
  background: {
    title: 'Keep deliveries up to date',
    text: 'For reliable dispatch updates, allow location all the time in your device settings. AVDAN shares location only while you are online.',
    action: 'Open settings',
  },
} as const

export function LocationSheets({ sheet, onAllow, onClose }: { sheet: LocationSheet; onAllow: () => void; onClose: () => void }) {
  const copy = COPY[sheet ?? 'explain']
  const act = () => {
    if (sheet === 'explain') return onAllow()
    onClose()
    void Linking.openSettings()
  }
  return (
    <Sheet visible={sheet !== null} title={copy.title} onClose={onClose}>
      <Txt color="muted">{copy.text}</Txt>
      <View style={{ gap: 8 }}>
        <Btn label={copy.action} onPress={act} />
        <Btn label="Not now" variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  )
}
