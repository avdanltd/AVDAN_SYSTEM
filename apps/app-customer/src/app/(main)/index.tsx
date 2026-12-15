import { View } from 'react-native'
import { useDesign } from '@avdan/mobile'

import { Home } from '@/modules/shop/components/home'

export default function HomeScreen() {
  const { t } = useDesign()
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Home />
    </View>
  )
}
