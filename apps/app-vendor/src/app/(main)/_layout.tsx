import { useEffect, useState, type ComponentProps } from 'react'
import { Keyboard, StyleSheet, View } from 'react-native'
import { Redirect, Tabs, usePathname } from 'expo-router'
import { DesignTabBar, useDesign, useSession, type DesignTab } from '@avdan/mobile'

import { useAccountGate } from '@/modules/account/hooks/use-account-gate'
import { useGateStore } from '@/modules/account/store/gate.store'
import { StoreGateError, StoreGateLoading, StoreGateScreen, SuspendedScreen, WrongAccountScreen } from '@/modules/account/components/store-gate-screen'
import { useAttention } from '@/modules/vendor/hooks/use-vendor'
import { DailyCheck } from '@/modules/vendor/components/daily-check'
import { PushPrompt } from '@/modules/account/components/push-prompt'
import { NewOrderChime } from '@/modules/vendor/components/new-order-alert'

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

const SELLING_TABS = [
  { key: 'index', label: 'Home', icon: 'home' },
  { key: 'orders', label: 'Orders', icon: 'box' },
  { key: 'catalog', label: 'Catalog', icon: 'store' },
  { key: 'profile', label: 'Profile', icon: 'user' },
]
// Before approval only Profile (store details, payout), Messages and Notifications are open.
const GATED_TABS = [
  { key: 'index', label: 'Status', icon: 'clock' },
  { key: 'profile', label: 'Profile', icon: 'user' },
]

/** The router owns navigation and back stacks; this maps its state onto the design's tab bar. */
function VendorTabBar({ state, navigateToTab, counts, gated }: TabBarProps & { counts: Record<string, number>; gated: boolean }) {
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
  const active = state.routes[state.index]?.name ?? 'index'
  const tabs: DesignTab[] = (gated ? GATED_TABS : SELLING_TABS).map((d) => ({ ...d, count: counts[d.key] ?? 0 }))
  if (typing) return null
  return (
    <DesignTabBar
      tabs={tabs}
      activeKey={active}
      onTab={(key) => {
        const route = state.routes.find((r) => r.name === key)
        if (route) navigateToTab(route.key)
      }}
    />
  )
}

/** Profile (and everything under it: Messages, Notifications, store details, payout) stays open. */
const onProfile = (pathname: string) => pathname === '/profile' || pathname.startsWith('/profile/')

function AuthedLayout() {
  const { t } = useDesign()
  const pathname = usePathname()
  const gate = useAccountGate()
  const { data: attention } = useAttention()
  const setReadOnly = useGateStore((s) => s.setReadOnly)
  // Suspended: the standalone notice shows first; "View account" continues read-only.
  const [suspendedAck, setSuspendedAck] = useState(false)

  const { status } = gate
  const gated = status === 'pending' || status === 'rejected'
  const blocked = gated && !onProfile(pathname)

  // Suspended stores can read everything and save only from Profile (Messages, Notifications).
  const readOnly = status === 'suspended' && !onProfile(pathname)
  useEffect(() => {
    setReadOnly(readOnly)
  }, [readOnly, setReadOnly])

  // Resolve the account state before any selling control mounts. Cached data keeps the app
  // usable offline; only a first load that fails stops here (never assumes the store may sell).
  if (gate.isLoading) return <StoreGateLoading />
  if (!gate.vendor || !status) return <StoreGateError onRetry={() => void gate.refetch()} retrying={gate.isRefetching} />

  if (status === 'suspended' && !suspendedAck) return <SuspendedScreen onContinue={() => setSuspendedAck(true)} />

  const counts = { orders: attention?.orders ?? 0, catalog: attention?.products ?? 0, profile: attention?.messages ?? 0 }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      {status === 'active' ? (
        <>
          <NewOrderChime />
          <DailyCheck />
          <PushPrompt />
        </>
      ) : null}
      <Tabs
        backBehavior="history"
        tabBar={(props) => <VendorTabBar {...props} counts={counts} gated={gated} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}
      >
        <Tabs.Screen name="index" options={{ title: gated ? 'Status' : 'Home' }} />
        <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
        <Tabs.Screen name="catalog" options={{ title: 'Catalog' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
      {blocked && (status === 'pending' || status === 'rejected') ? (
        <View style={StyleSheet.absoluteFill}>
          <StoreGateScreen status={status} vendor={gate.vendor} onRefresh={() => void gate.refetch()} refreshing={gate.isRefetching} />
        </View>
      ) : null}
    </View>
  )
}

export default function MainLayout() {
  const { isAuthenticated, role } = useSession()
  if (!isAuthenticated) return <Redirect href="/login" />
  // Checked before anything asks for a store: the API refuses these accounts.
  if (role && role !== 'vendor') return <WrongAccountScreen />
  return <AuthedLayout />
}
