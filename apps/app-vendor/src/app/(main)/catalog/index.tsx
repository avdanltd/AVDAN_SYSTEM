import { View } from 'react-native'
import { useDesign } from '@avdan/mobile'

import { VendorHeader } from '@/components/vendor-header'
import { Catalog } from '@/modules/vendor/components/catalog'

export default function CatalogScreen() {
  const { t } = useDesign()
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <VendorHeader title="Catalog" />
      <Catalog />
    </View>
  )
}
