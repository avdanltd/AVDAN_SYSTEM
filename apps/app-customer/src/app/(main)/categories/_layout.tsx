import { Stack } from 'expo-router'
import { useDesign } from '@avdan/mobile'

// Screens draw their own design Toolbar, so the native header stays off.
export default function CategoriesLayout() {
  const { t } = useDesign()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }} />
}
