import { View } from 'react-native'
import { Redirect, Tabs } from 'expo-router'
import { Home, Package, Store, User } from 'lucide-react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { fonts, useSession, useTheme } from '@avdan/mobile'

import { useAttention } from '@/modules/vendor/hooks/use-vendor'
import { DailyCheck } from '@/modules/vendor/components/daily-check'
import { PayoutNudge } from '@/modules/vendor/components/payout-nudge'
import { NewOrderAlert } from '@/modules/vendor/components/new-order-alert'
import { RejectedProductAlert } from '@/modules/vendor/components/rejected-product-alert'

export default function MainLayout() {
  const { isAuthenticated } = useSession()
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { data: attention } = useAttention()

  if (!isAuthenticated) {
    return <Redirect href="/login" />
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <PayoutNudge />
      <DailyCheck />
      <NewOrderAlert />
      <RejectedProductAlert />
      <Tabs
        backBehavior="history"
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.subtleForeground,
          sceneStyle: { backgroundColor: colors.background },
          tabBarStyle: {
            height: 58 + insets.bottom,
            paddingBottom: insets.bottom + 6,
            paddingTop: 8,
            borderTopColor: colors.border,
            backgroundColor: colors.background,
          },
          tabBarLabelStyle: { fontFamily: fonts.sansSemiBold, fontSize: 11, letterSpacing: 0.2 },
        }}
      >
        <Tabs.Screen
          name="index"
          options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Home color={color} size={size} /> }}
        />
        <Tabs.Screen
          name="orders"
          options={{
            title: 'Orders',
            tabBarBadge: attention?.orders ? attention.orders : undefined,
            tabBarIcon: ({ color, size }) => <Package color={color} size={size} /> }}
        />
        <Tabs.Screen
          name="catalog"
          options={{
            title: 'Catalog',
            tabBarBadge: attention?.products ? attention.products : undefined,
            tabBarIcon: ({ color, size }) => <Store color={color} size={size} /> }}
        />
        <Tabs.Screen
          name="profile"
          options={{ title: 'Profile', tabBarBadge: attention?.messages ? attention.messages : undefined, tabBarIcon: ({ color, size }) => <User color={color} size={size} /> }}
        />
      </Tabs>
    </View>
  )
}
