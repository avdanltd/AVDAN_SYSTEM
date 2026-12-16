import '@/tasks/location-task'

import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { Slot, router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import * as SystemUI from 'expo-system-ui'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import Toast from 'react-native-toast-message'
import Constants from 'expo-constants'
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
  Txt,
  authService,
  configureApiClient,
  configureQueryNetworking,
  designFontAssets,
  secureStorage,
  toastConfig,
  useAuthStore,
  useDesign,
  useSessionNotice,
  useTheme,
} from '@avdan/mobile'

import { stopLocationUpdates } from '@/modules/auth/lib/stop-location'

SplashScreen.preventAutoHideAsync()

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1 } },
})

// The shared client takes its base URL and its 401 behaviour by injection so the package does
// not have to import expo-router or expo-constants itself. Must run before any query fires.
configureApiClient({
  baseUrl: (Constants.expoConfig?.extra?.apiUrl as string | undefined) ?? 'http://localhost:8000',
  wsUrl: Constants.expoConfig?.extra?.wsUrl as string | undefined,
  devHostUri: Constants.expoConfig?.hostUri,
  // The session ended and could not be refreshed (tokens are already cleared): stop sharing
  // location, drop the signed-in user so sign-in does not bounce back, and say why.
  onUnauthorized: () => {
    const signedIn = !!useAuthStore.getState().user
    void stopLocationUpdates()
    useSessionNotice.getState().setSessionEnded(true)
    useAuthStore.getState().clearUser()
    queryClient.clear()
    // Before the first screen is mounted there is nothing to navigate; the auth gate redirects.
    if (signedIn) router.replace('/login')
  },
})

// React Query's default online detection listens for browser online/offline events, which don't
// exist in React Native — without this, queries can get stuck permanently "paused" (see the
// helper's own doc comment). Must also run before any query fires.
configureQueryNetworking()

/** The in-app launch view: the original stacked logo and the app's name. */
function LaunchScreen() {
  const { t } = useDesign()
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, backgroundColor: t.bg }}>
      <AvdanStackedLogo placement="splash" />
      <Txt variant="section">Rider</Txt>
    </View>
  )
}

function AppShell() {
  const { colors, isDark } = useTheme()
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
          // Only a rejected session clears the tokens: a dropped connection at launch must not
          // sign the rider out for good.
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
