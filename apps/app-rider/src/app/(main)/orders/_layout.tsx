import { Stack } from 'expo-router'
import { useDesign } from '@avdan/mobile'

export default function OrdersLayout() {
  const { t } = useDesign()
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }}>
      <Stack.Screen name="index" />
      {/* The detail screen draws its own toolbar (back, title) from the shared design system. */}
      <Stack.Screen name="[id]/index" />
    </Stack>
  )
}
