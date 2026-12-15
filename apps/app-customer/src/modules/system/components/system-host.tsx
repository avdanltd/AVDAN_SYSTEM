import { useEffect } from 'react'
import { Linking, Platform, StyleSheet, View } from 'react-native'
import { usePathname } from 'expo-router'
import { useQueryClient } from '@tanstack/react-query'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { EmptyBlock, Notice, useDesign } from '@avdan/mobile'

import { useAuthIntent } from '@/modules/shop/store/auth-intent.store'
import { useConnectivity } from '../use-connectivity'
import { useSystem } from '../system.store'

const STORE_URL =
  Platform.OS === 'ios' ? process.env.EXPO_PUBLIC_STORE_URL_IOS : process.env.EXPO_PUBLIC_STORE_URL_ANDROID

/** Full-page state (maintenance, update required) over the whole app. */
function FullPage({ children }: { children: React.ReactNode }) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <View
      accessibilityViewIsModal
      style={[StyleSheet.absoluteFill, { backgroundColor: t.bg, justifyContent: 'center', paddingHorizontal: 18, paddingTop: insets.top, paddingBottom: insets.bottom }]}
    >
      {children}
    </View>
  )
}

/**
 * Mounted once in the root layout. Owns every app-wide system state: the offline and slow banners
 * (a transient overlay under the status bar, so no screen has to reserve space for it), the
 * maintenance and update-required pages, and the "please sign in again" prompt after a session
 * expires (it reuses the guest sign-in sheet so the customer returns to the same screen).
 */
export function SystemHost() {
  const { offline, slow } = useConnectivity()
  const maintenance = useSystem((s) => s.maintenance)
  const updateRequired = useSystem((s) => s.updateRequired)
  const sessionExpired = useSystem((s) => s.sessionExpired)
  const set = useSystem((s) => s.set)
  const queryClient = useQueryClient()
  const insets = useSafeAreaInsets()
  const pathname = usePathname()

  useEffect(() => {
    if (!sessionExpired) return
    set({ sessionExpired: false })
    useAuthIntent.getState().open(
      { title: 'Please sign in again', text: 'Your session has expired. Sign in to pick up where you left off.' },
      pathname,
      null,
    )
  }, [sessionExpired, pathname, set])

  if (updateRequired) {
    return (
      <FullPage>
        <EmptyBlock
          icon="refresh"
          title="Update required"
          text="Install the latest version of AVDAN to keep shopping."
          action={STORE_URL ? 'Update AVDAN' : undefined}
          onAction={STORE_URL ? () => void Linking.openURL(STORE_URL) : undefined}
        />
      </FullPage>
    )
  }

  if (maintenance) {
    return (
      <FullPage>
        <EmptyBlock
          icon="clock"
          title="We’ll be back soon"
          text="AVDAN is temporarily unavailable while we make improvements."
          action="Try again"
          onAction={() => {
            // Cleared first; a still-503 answer from the refetch below raises it again.
            set({ maintenance: false })
            void queryClient.invalidateQueries()
          }}
        />
      </FullPage>
    )
  }

  if (!offline && !slow) return null
  return (
    <View pointerEvents="none" style={[styles.banner, { top: insets.top + 6 }]}>
      {offline ? (
        <Notice tone="warn" icon="offline">Offline. Showing saved items. Reconnect to check prices and stock.</Notice>
      ) : (
        <Notice tone="info" icon="clock">Slow connection. Still loading…</Notice>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  banner: { position: 'absolute', left: 18, right: 18 },
})
