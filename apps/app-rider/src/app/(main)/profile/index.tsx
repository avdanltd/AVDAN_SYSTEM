import { View } from 'react-native'
import { useDesign } from '@avdan/mobile'

import { RiderHeader } from '@/components/rider-header'
import { Profile } from '@/modules/rider/components/profile'

export default function ProfileScreen() {
  const { t } = useDesign()
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <RiderHeader title="Profile" />
      <Profile />
    </View>
  )
}
