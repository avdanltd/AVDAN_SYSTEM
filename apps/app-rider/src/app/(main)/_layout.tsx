import { useEffect, useState, type ComponentProps } from 'react'
import { Keyboard, View } from 'react-native'
import { Redirect, Tabs } from 'expo-router'
import { DesignTabBar, useDesign, useSession, type DesignTab } from '@avdan/mobile'

import { PushPrompt } from '@/components/push-prompt'
import { NewPickupAlert } from '@/modules/rider/components/new-pickup-alert'

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

const TABS: DesignTab[] = [
  { key: 'index', label: 'Home', icon: 'home' },
  { key: 'orders', label: 'Orders', icon: 'box' },
  { key: 'profile', label: 'Profile', icon: 'user' },
]

/** The router owns navigation and back stacks; this maps its state onto the design's tab bar. */
function RiderTabBar({ state, navigateToTab }: TabBarProps) {
  const [typing, setTyping] = useState(false)
  // The bar rides up on top of the keyboard on Android; hide it while typing so forms keep their room.
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true))
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  if (typing) return null
  return (
    <DesignTabBar
      tabs={TABS}
      activeKey={state.routes[state.index]?.name ?? 'index'}
      onTab={(key) => {
        const route = state.routes.find((r) => r.name === key)
        if (route) navigateToTab(route.key)
      }}
    />
  )
}

export default function MainLayout() {
  const { isAuthenticated } = useSession()
  const { t } = useDesign()

  if (!isAuthenticated) {
    return <Redirect href="/login" />
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <NewPickupAlert />
      <PushPrompt />
      <Tabs
        backBehavior="history"
        tabBar={(props) => <RiderTabBar {...props} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
        {/* "profile" (the directory): the folder has its own Stack for the pushed screens. */}
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </View>
  )
}
