import { useEffect, useState, type ComponentProps } from 'react'
import { Keyboard, View } from 'react-native'
import { Redirect, Tabs, router } from 'expo-router'
import { Btn, DesignTabBar, EmptyBlock, useDesign, useSession, type DesignTab } from '@avdan/mobile'

import { PushPrompt } from '@/components/push-prompt'
import { useSignOut } from '@/modules/auth/hooks/use-sign-out'
import { PickupAlertProvider } from '@/modules/rider/components/new-pickup-alert'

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
        if (!route) return
        // An order opened from Home, an alert or a notification sits in the Orders stack with no
        // list under it; the Orders tab must still show the list.
        const nested = (route as { state?: { index?: number; routes: { name: string }[] } }).state
        const top = nested?.routes[nested.index ?? nested.routes.length - 1]?.name
        if (key === 'orders' && top && top !== 'index') router.dismissTo('/orders')
        else navigateToTab(route.key)
      }}
    />
  )
}

/** A vendor or customer can sign in with valid credentials, but nothing here works for them. */
function NotARider() {
  const { t } = useDesign()
  const { signOut, busy } = useSignOut()
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 16, gap: 8, backgroundColor: t.bg }}>
      <EmptyBlock
        icon="alert"
        title="This app is for riders"
        text="The account you signed in with is not a rider account. Sign out and use your rider email."
      />
      <Btn label="Sign out" busy={busy} busyLabel="Signing out…" onPress={() => void signOut()} />
    </View>
  )
}

export default function MainLayout() {
  const { isAuthenticated, role } = useSession()
  const { t } = useDesign()

  if (!isAuthenticated) {
    return <Redirect href="/login" />
  }

  if (role !== 'rider') return <NotARider />

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <PickupAlertProvider>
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
      </PickupAlertProvider>
    </View>
  )
}
