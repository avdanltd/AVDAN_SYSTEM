import { View } from 'react-native'
import { useDesign } from '@avdan/mobile'

import { RiderHeader } from '@/components/rider-header'
import { Dashboard } from '@/modules/rider/components/dashboard'

export default function HomeScreen() {
  const { t } = useDesign()
  // Dashboard is its own ScrollView (it owns pull-to-refresh), so this must NOT wrap it
  // in another one — nested vertical ScrollViews break scrolling and the refresh gesture.
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <RiderHeader brand title="AVDAN Rider" />
      <Dashboard />
    </View>
  )
}
