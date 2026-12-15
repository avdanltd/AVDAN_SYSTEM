import type { ComponentProps } from 'react'
import { Tabs } from 'expo-router'
import { DesignTabBar, useDesign, type DesignTab } from '@avdan/mobile'

import { cartCount, useCartStore } from '@/modules/shop/store/cart.store'
import { DeliveryCodePopup } from '@/modules/shop/components/delivery-code-popup'
import { ReviewPromptPopup } from '@/modules/shop/components/review-prompt-popup'
import { usePendingDeliveryCodes } from '@/modules/shop/hooks/use-shop'

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0]

const TAB_DEFS: { key: string; label: string; icon: string }[] = [
  { key: 'index', label: 'Home', icon: 'home' },
  { key: 'vendors', label: 'Stores', icon: 'store' },
  { key: 'cart', label: 'Cart', icon: 'cart' },
  { key: 'orders', label: 'Orders', icon: 'box' },
  { key: 'profile', label: 'Profile', icon: 'user' },
]

/** The router owns navigation and back stacks; this only maps its state to the design's tab bar. */
function CustomerTabBar({ state, navigateToTab, counts }: TabBarProps & { counts: Record<string, number> }) {
  const active = state.routes[state.index]?.name ?? 'index'
  const tabs: DesignTab[] = TAB_DEFS.map((d) => ({ ...d, count: counts[d.key] ?? 0 }))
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

// This app is publicly browsable — AVDAN is a storefront, not a members-only tool. Login is only
// required to actually buy (checkout) or to view account-specific data (orders, profile), each of
// which guards itself with <SignInGate> — see modules/shop/components/sign-in-gate.tsx. Do not
// re-add a blanket redirect here; that would force account creation just to look at products,
// which is a straightforward conversion killer for an e-commerce app. web-customer's proxy.ts
// already gets this right (`PROTECTED_PATHS = ['/orders', '/checkout', '/profile', ...]`,
// "Everything else is publicly browsable") — this mirrors that same per-route policy on mobile.
export default function MainLayout() {
  const { t } = useDesign()
  const lines = useCartStore((s) => s.lines)
  const count = cartCount(lines)
  const { data: pendingCodes } = usePendingDeliveryCodes()
  const codeCount = pendingCodes?.length ?? 0
  // Cart shows the real count; Orders shows deliveries waiting on the customer's code.
  const counts = { cart: count, orders: codeCount }

  return (
    <>
      <Tabs
        tabBar={(props) => <CustomerTabBar {...props} counts={counts} />}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: t.bg } }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="vendors" options={{ title: 'Stores' }} />
        <Tabs.Screen name="cart" options={{ title: 'Cart' }} />
        <Tabs.Screen name="orders" options={{ title: 'Orders' }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
        {/* Registered routes, hidden from the tab bar — reached via push, not a tab */}
        <Tabs.Screen name="products" options={{ href: null }} />
        <Tabs.Screen name="businesses" options={{ href: null }} />
        <Tabs.Screen name="categories" options={{ href: null }} />
        <Tabs.Screen name="search" options={{ href: null }} />
        <Tabs.Screen name="checkout" options={{ href: null }} />
      </Tabs>
      <DeliveryCodePopup />
      <ReviewPromptPopup />
    </>
  )
}
