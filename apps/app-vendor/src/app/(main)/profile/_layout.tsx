import { Stack } from 'expo-router'
import { useDesign } from '@avdan/mobile'

/** Every profile screen draws its own design toolbar, so the native header stays off. */
export default function ProfileLayout() {
  const { t } = useDesign()
  return <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.bg } }} />
}
