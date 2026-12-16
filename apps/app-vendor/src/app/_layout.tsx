import { useCallback, useEffect, useState } from 'react'
import { View } from 'react-native'
import { Slot } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import * as SystemUI from 'expo-system-ui'
import { MutationCache, QueryClient, QueryClientProvider } from '@tanstack/react-query'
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
  ApiClientError,
  AvdanStackedLogo,
  LegalModalHost,
  ThemeProvider,
  authService,
  configureApiClient,
  configureQueryNetworking,
  designFontAssets,
  secureStorage,
  toastConfig,
  useAuthStore,
  useDesign,
  usePushNotifications,
  useTheme,
} from '@avdan/mobile'
import Constants from 'expo-constants'
import { router } from 'expo-router'

import { blockWritesWhenSuspended } from '@/modules/account/lib/write-guard'
import { useGateStore } from '@/modules/account/store/gate.store'
import { useAuthNotice } from '@/modules/auth/store/auth-notice.store'

SplashScreen.preventAutoHideAsync()

const queryClient = new QueryClient({
  // A suspended store is read-only: any save started outside Profile is stopped before it is
  // sent (the server refuses it as well). Sign-out is not a mutation, so it is never stopped.
  mutationCache: new MutationCache({ onMutate: blockWritesWhenSuspended }),
  defaultOptions: { queries: { retry: 1 } },
})

// The shared client takes its base URL and its 401 behaviour by injection so the package does
// not have to import expo-router or expo-constants itself. Must run before any query fires.
configureApiClient({
  baseUrl: (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://localhost:8000',
  wsUrl: Constants.expoConfig?.extra?.wsUrl as string | undefined,
  devHostUri: Constants.expoConfig?.hostUri,
  // The server ended the session and the refresh token could not rescue it (tokens are already
  // cleared). Drop the signed-in user so the sign-in screen does not bounce straight back in,
  // and tell the vendor why they are looking at it.
  onUnauthorized: () => {
    useAuthStore.getState().clearUser()
    useGateStore.getState().setReadOnly(false)
    queryClient.clear()
    useAuthNotice.getState().setSessionEnded(true)
    router.replace('/login')
  },
})

// React Query's default online detection listens for browser online/offline events, which don't
// exist in React Native — without this, queries can get stuck permanently "paused" (see the
// helper's own doc comment). Must also run before any query fires.
configureQueryNetworking()


/** The in-app launch view: the original stacked logo, centred. */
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
  const [isHydrating, setIsHydrating] = useState(true)
  const setUser = useAuthStore((s) => s.setUser)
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

  // Keep the native root background in step with the theme so rotations and overscroll
  // don't flash white in dark mode.
  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background).catch(() => {})
  }, [colors.background])

  useEffect(() => {
    async function hydrate() {
      const { accessToken } = await secureStorage.getTokens()
      if (accessToken) {
        try {
          const user = await authService.getMe()
          setUser(user)
        } catch (e) {
          // Only a rejected session clears the tokens. A dropped connection at launch must not
          // sign the vendor out; they land on sign-in and can come straight back.
          if (e instanceof ApiClientError && (e.status === 401 || e.status === 403)) await secureStorage.clear()
        }
      }
      setIsHydrating(false)
    }
    hydrate()
  }, [setUser])

  useEffect(() => {
    if (!isHydrating && fontsLoaded) {
      SplashScreen.hideAsync()
    }
  }, [isHydrating, fontsLoaded])

  if (isHydrating || !fontsLoaded) {
    return <LaunchScreen />
  }

  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Slot />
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
