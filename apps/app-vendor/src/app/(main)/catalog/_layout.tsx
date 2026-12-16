import { Stack } from 'expo-router'
import { useDesign } from '@avdan/mobile'

/**
 * Catalog stack. Inventory and the product form draw their own toolbar (design system), so the
 * native header is off everywhere.
 */
export default function CatalogLayout() {
  const { t } = useDesign()
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="inventory" />
      <Stack.Screen name="new" />
      <Stack.Screen name="[id]" />
    </Stack>
  )
}
