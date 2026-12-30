import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import * as SystemUI from 'expo-system-ui'
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'
import { useFonts } from 'expo-font'
import {
  BricolageGrotesque_400Regular,
  BricolageGrotesque_500Medium,
  BricolageGrotesque_600SemiBold,
  BricolageGrotesque_700Bold,
} from '@expo-google-fonts/bricolage-grotesque'
import {
  PlayfairDisplay_600SemiBold,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_700Bold_Italic,
} from '@expo-google-fonts/playfair-display'

import {
  AvdanStackedLogo,
  LegalModalHost,
  ThemeProvider,
  authService,
  configureApiClient,
  configureQueryNetworking,
  designFontAssets,
  useDesign,
  secureStorage,
  toastConfig,
  useAuthStore,
  usePushNotifications,
  useTheme,
} from '@avdan/mobile'
import Constants from 'expo-constants'
import { router } from 'expo-router'

import { GuestSheetHost } from '@/modules/shop/components/guest-sheet-host'
import { useSyncSavedLists } from '@/modules/shop/hooks/use-sync-saved-lists'
import { useCartStore } from '@/modules/shop/store/cart.store'
import { useFollowingStore } from '@/modules/shop/store/following.store'
import { useWishlistStore } from '@/modules/shop/store/wishlist.store'
import { OnboardingScreen } from '@/modules/onboarding/components/onboarding-screen'
import { useOnboarding } from '@/modules/onboarding/onboarding.store'
import { SystemHost } from '@/modules/system/components/system-host'
import { handleSessionExpired, reportApiFailure } from '@/modules/system/system.store'

// Products and stores sit above the tabs in this stack; start on the tabs, not on them.
export const unstable_settings = { anchor: '(main)' }

SplashScreen.preventAutoHideAsync()

// The shared client takes its base URL and its 401 behaviour by injection so the package does
// not have to import expo-router or expo-constants itself. Must run before any query fires.
configureApiClient({
  baseUrl: (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://localhost:8000',
  wsUrl: Constants.expoConfig?.extra?.wsUrl as string | undefined,
  devHostUri: Constants.expoConfig?.hostUri,
  // Signed-in customers get a "please sign in again" prompt on the same screen (SystemHost).
  onUnauthorized: handleSessionExpired,
})

// React Query's default online detection listens for browser online/offline events, which don't
// exist in React Native — without this, queries can get stuck permanently "paused" (see the
// helper's own doc comment). Must also run before any query fires.
configureQueryNetworking()

const queryClient = new QueryClient({
  // Real API statuses (503 maintenance, 426 update required) raise the system pages.
  queryCache: new QueryCache({ onError: reportApiFailure }),
  mutationCache: new MutationCache({ onError: reportApiFailure }),
  defaultOptions: { queries: { retry: 1 } },
})

/** The in-app launch view: the original stacked logo, centred (150 x 160). */
function LaunchScreen() {
  const { t } = useDesign()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.bg }}>
      <AvdanStackedLogo placement="splash" />
    </View>
  )
}

function AppShell() {
  const { colors, isDark } = useTheme()
  // Registers this device for push after sign-in (skipped in builds without push credentials —
  // see PUSH_AVAILABLE) and opens the order a tapped notification is about.
  const openOrder = useCallback((id: string) => {
    router.push({ pathname: '/orders/[id]', params: { id } })
  }, [])
  usePushNotifications({ onOpenOrder: openOrder })
  useSyncSavedLists()
  const [isHydrating, setIsHydrating] = useState(true)
  const setUser = useAuthStore((s) => s.setUser)
  const hydrateCart = useCartStore((s) => s.hydrate)
  const [fontsLoaded] = useFonts({
    BricolageGrotesque_400Regular,
    BricolageGrotesque_500Medium,
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    PlayfairDisplay_600SemiBold,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_700Bold_Italic,
    ...designFontAssets,
  })
  const hydrateWishlist = useWishlistStore((s) => s.hydrate)
  const hydrateFollowing = useFollowingStore((s) => s.hydrate)
  const onboardingSeen = useOnboarding((s) => s.seen)

  // Keep the native root background in step with the theme so rotations and overscroll
  // don't flash white in dark mode.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {})
  }, [colors.background])

  useEffect(() => {
    async function hydrate() {
      // Nothing here may throw uncaught — `isHydrating` gates the entire app behind
      // `<BrandLoader />`, so any unhandled rejection (a corrupted/inaccessible secure-storage
      // entry, a platform quirk, anything) permanently strands the app on the loading screen
      // with no products, no navigation, nothing. Any failure here should degrade to "not logged
      // in" and let the public app load, never hang it.
      try {
        const { accessToken } = await secureStorage.getTokens()
        await Promise.all([
          (async () => {
            if (accessToken) {
              try {
                const user = await authService.getMe()
                setUser(user)
              } catch {
                await secureStorage.clear()
              }
            }
          })(),
          hydrateCart(),
          hydrateWishlist(),
          hydrateFollowing(),
          useOnboarding.getState().hydrate(Boolean(accessToken)),
        ])
      } catch {
        // Fall through to finally — proceed unauthenticated rather than hang forever.
      } finally {
        setIsHydrating(false)
      }
    }
    hydrate()
  }, [setUser, hydrateCart, hydrateWishlist, hydrateFollowing])

  useEffect(() => {
    if (!isHydrating && fontsLoaded) {
      SplashScreen.hideAsync()
    }
  }, [isHydrating, fontsLoaded])

  if (isHydrating || !fontsLoaded) {
    return <LaunchScreen />
  }

  // First launch of an install: the intro, once, before the first Home.
  if (onboardingSeen === false) {
    return (
      <>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <OnboardingScreen onDone={() => useOnboarding.getState().complete()} />
      </>
    )
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      {/* The product screen sits here, above the tabs, not inside them: a tab keeps its own
          history, so Back from one product used to show the product opened before it. Here each
          Back returns to wherever that product was opened from. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(main)" />
        <Stack.Screen name="products/[id]/index" />
        <Stack.Screen name="store/[slug]" />
        <Stack.Screen name="store-reviews/[id]" />
        <Stack.Screen name="categories/index" />
        <Stack.Screen name="categories/[id]/index" />
        <Stack.Screen name="products/index" />
        <Stack.Screen name="businesses/[slug]" />
        <Stack.Screen name="search" />
      </Stack>
      <GuestSheetHost />
      <SystemHost />
      <LegalModalHost />
      <Toast config={toastConfig} />
    </>
  )
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <QueryClientProvider client={queryClient}>
          <AppShell />
        </QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  )
}
