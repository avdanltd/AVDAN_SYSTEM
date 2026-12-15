import { Stack } from 'expo-router'
import { useDesign } from '@avdan/mobile'

/** Every order screen draws its own design toolbar, so the native header stays off. */
export default function OrdersLayout() {
  const { t } = useDesign()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }} />
}
