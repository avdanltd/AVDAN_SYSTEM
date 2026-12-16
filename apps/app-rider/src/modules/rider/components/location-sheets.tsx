import { Linking, View } from 'react-native'
import { Btn, Sheet, Txt } from '@avdan/mobile'

import type { LocationSheet } from '../hooks/use-go-online'

const COPY = {
  explain: {
    title: 'Allow location access?',
    text: 'AVDAN Rider uses your location while you are online so dispatch can manage assignments and customers can follow deliveries, including when the app is closed. Choose “while using the app” to continue.',
    action: 'Continue',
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
