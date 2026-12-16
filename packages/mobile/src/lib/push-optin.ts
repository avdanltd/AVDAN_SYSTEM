import { useCallback, useEffect, useRef, useState } from 'react'
import * as Notifications from 'expo-notifications'
import * as SecureStore from 'expo-secure-store'

import { useAuthStore } from '../auth/store/auth.store'
import { PUSH_AVAILABLE, registerDevice } from './push'

const DISMISS_MS = 7 * 24 * 60 * 60 * 1000

interface Options {
  /** Called with the order id when the user taps a push about an order. */
  onOpenOrder: (orderId: string) => void
}

export interface PushOptIn {
  /** True when the app should show its own "why notifications" sheet before the OS prompt. */
  shouldAsk: boolean
  /** The "Enable notifications" button: only now does the OS permission prompt appear. */
  enable: () => Promise<void>
  /** "Not now": hide the sheet for a week. The OS prompt is never shown. */
  dismiss: () => void
}

/**
 * Opt-in sibling of `usePushNotifications`, for an app that explains itself before asking
 * (the vendor app's "Never miss an order" sheet). The original hook asks the OS immediately at
 * sign-in and is left untouched for the rider and customer apps.
 *
 * - Permission already granted: registers the device silently (a token refresh, no prompt).
 * - Permission not yet asked: does nothing until `enable()`; `shouldAsk` tells the app to show
 *   its sheet.
 * - Permission denied, or push unavailable in this build: nothing to ask.
 * Also routes a tapped notification to its order, like the original.
 */
export function usePushOptIn({ onOpenOrder }: Options): PushOptIn {
  const userId = useAuthStore((s) => s.user?.id)
  const lastResponse = Notifications.useLastNotificationResponse()
  const handledResponseId = useRef<string | null>(null)
  const [shouldAsk, setShouldAsk] = useState(false)
  const dismissKey = userId ? `avdan_push_prompt_dismissed_${userId.replace(/[^A-Za-z0-9._-]/g, '')}` : null

  useEffect(() => {
    setShouldAsk(false)
    if (!PUSH_AVAILABLE || !userId || !dismissKey) return
    let cancelled = false
    void (async () => {
      try {
        const perm = await Notifications.getPermissionsAsync()
        if (cancelled) return
        if (perm.granted) {
          await registerDevice()
          return
        }
        if (!perm.canAskAgain) return
        const raw = await SecureStore.getItemAsync(dismissKey)
        if (cancelled) return
        if (raw && Date.now() < Number(raw)) return
        setShouldAsk(true)
      } catch {
        // Push is a convenience: never let it break the app.
      }
    })()
    return () => {
      cancelled = true
    }
  }, [userId, dismissKey])

  useEffect(() => {
    if (!PUSH_AVAILABLE || !userId || !lastResponse) return
    const id = lastResponse.notification.request.identifier
    if (handledResponseId.current === id) return
    handledResponseId.current = id
    const orderId = lastResponse.notification.request.content.data?.order_id
    if (typeof orderId === 'string') onOpenOrder(orderId)
  }, [lastResponse, userId, onOpenOrder])

  const enable = useCallback(async () => {
    setShouldAsk(false)
    try {
      await registerDevice()
    } catch {
      // Declined, offline or no credentials: the next launch checks again.
    }
  }, [])

  const dismiss = useCallback(() => {
    setShouldAsk(false)
    if (dismissKey) SecureStore.setItemAsync(dismissKey, String(Date.now() + DISMISS_MS)).catch(() => {})
  }, [dismissKey])

  return { shouldAsk, enable, dismiss }
}
