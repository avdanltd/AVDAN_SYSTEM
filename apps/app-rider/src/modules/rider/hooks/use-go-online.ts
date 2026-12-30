import { useEffect, useState } from 'react'
import { AppState } from 'react-native'
import * as Location from 'expo-location'

import { hasAgreedToLocationDisclosure, recordLocationDisclosureAgreed } from '@/lib/location-disclosure'

import { useAvailability } from './use-availability'

export type LocationSheet = 'explain' | 'denied' | 'background' | null

/**
 * The availability switch with its location steps: explain before the system asks, refuse to go
 * online without location, and point at the background setting once online.
 */
export function useGoOnline() {
  const availability = useAvailability()
  const [sheet, setSheet] = useState<LocationSheet>(null)

  const goOnline = () =>
    availability.mutate(true, {
      onSuccess: async () => {
        try {
          const background = await Location.getBackgroundPermissionsAsync()
          if (!background.granted) setSheet('background')
        } catch {
          // No background location in this build (Expo Go).
        }
      },
    })

  const toggle = async (next: boolean) => {
    if (!next) return availability.mutate(false)
    // The disclosure comes before any location permission, every first time, even when the phone
    // already allows location for another reason.
    if (!(await hasAgreedToLocationDisclosure())) {
      setSheet('explain')
      return
    }
    try {
      const foreground = await Location.getForegroundPermissionsAsync()
      if (!foreground.granted) {
        setSheet(foreground.canAskAgain ? 'explain' : 'denied')
        return
      }
    } catch {
      // Permission state unknown: the location hooks still ask for themselves.
    }
    goOnline()
  }

  const allow = async () => {
    setSheet(null)
    await recordLocationDisclosureAgreed()
    const result = await Location.requestForegroundPermissionsAsync().catch(() => null)
    if (result?.granted) goOnline()
    else setSheet('denied')
  }

  // Coming back from system settings: close a sheet whose permission is now granted.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return
      try {
        const foreground = await Location.getForegroundPermissionsAsync()
        const background = await Location.getBackgroundPermissionsAsync()
        setSheet((open) =>
          (open === 'denied' && foreground.granted) || (open === 'background' && background.granted) ? null : open,
        )
      } catch {
        // Leave the sheet as it is.
      }
    })
    return () => sub.remove()
  }, [])

  return { toggle, allow, sheet, closeSheet: () => setSheet(null), isPending: availability.isPending }
}
