import { Stack } from 'expo-router'
import { fonts, useTheme } from '@avdan/mobile'

export default function OrdersLayout() {
  const { colors } = useTheme()
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.foreground,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 18 },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      {/* The detail screen draws its own toolbar (back, title) from the shared design system. */}
      <Stack.Screen name="[id]/index" options={{ headerShown: false }} />
    </Stack>
  )
}
