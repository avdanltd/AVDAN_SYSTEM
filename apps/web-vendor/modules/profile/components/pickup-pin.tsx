'use client'

import { useState } from 'react'
import { Loader2, LocateFixed, MapPin } from 'lucide-react'
import { Button } from '@avdan/ui'
import { formatVendorLocation } from '@avdan/types'

import { Notice } from '@/components/ui-vendor'

type PinState = 'idle' | 'locating' | 'unsupported' | 'denied' | 'unavailable' | 'timeout' | 'saveFailed'

const MESSAGE: Partial<Record<PinState, string>> = {
  unsupported: 'This browser does not support location. Try a location-enabled device.',
  denied: 'Permission denied. Allow location access for this site in your browser settings, then retry.',
  unavailable: 'Your device could not work out its position. Move somewhere with better signal and retry.',
  timeout: 'Location timed out. Check your signal and retry.',
  saveFailed: 'We found your location but could not save it. Your previous pin is unchanged. Please retry.',
}

/**
 * The pickup pin. Location is requested only after the vendor presses the button, and the server's
 * existing coordinates stay in place until a replacement has actually been saved.
 */
export function PickupPin({
  lat,
  lng,
  city,
  state,
  onSave,
}: {
  lat: number | null | undefined
  lng: number | null | undefined
  city: string | null | undefined
  state: string | null | undefined
  /** Saves the pin on its own; rejects when the server refuses it. */
  onSave: (coords: { lat: number; lng: number }) => Promise<unknown>
}) {
  const [pin, setPin] = useState<PinState>('idle')
  const saved = lat != null && lng != null
  const place = formatVendorLocation(city, state)

  function locate() {
    if (pin === 'locating') return
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setPin('unsupported')
      return
    }
    setPin('locating')
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSave({ lat: pos.coords.latitude, lng: pos.coords.longitude }).then(
          () => setPin('idle'),
          () => setPin('saveFailed'),
        )
      },
      (err) => setPin(err.code === 1 ? 'denied' : err.code === 3 ? 'timeout' : 'unavailable'),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 },
    )
  }

  const problem = MESSAGE[pin]

  return (
    <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-4">
      <div className="flex items-start gap-3">
        <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0">
          <h4 className="text-sm font-bold text-foreground">Pickup pin</h4>
          <p className="text-sm text-muted-foreground">
            Share your location while you stand at the exact spot riders collect from. It decides the delivery fee and
            how riders are matched to you.
          </p>
        </div>
      </div>

      {pin === 'locating' && <Notice tone="blue">Finding your location…</Notice>}
      {problem && <Notice tone={pin === 'saveFailed' ? 'red' : 'gold'} urgent={pin === 'saveFailed'}>{problem}</Notice>}
      {pin === 'idle' &&
        (saved ? (
          <Notice
            tone="green"
            action={
              <a
                className="inline-flex min-h-11 items-center px-2 text-sm font-bold underline"
                href={`https://www.google.com/maps?q=${lat},${lng}`}
                target="_blank"
                rel="noreferrer"
              >
                View on map
              </a>
            }
          >
            Pickup pin saved{place ? ` · ${place}` : ''}
          </Notice>
        ) : (
          <Notice tone="gold">
            Set a pickup pin for accurate delivery fees and rider matching. Until then customers pay only the flat fee and
            riders cannot be matched by distance.
          </Notice>
        ))}

      <Button type="button" variant={saved ? 'outline' : 'default'} className="min-h-11" onClick={locate} disabled={pin === 'locating'}>
        {pin === 'locating' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden /> : <LocateFixed className="mr-2 h-4 w-4" aria-hidden />}
        {pin === 'locating' ? 'Locating…' : saved ? 'Update my location' : 'Use my current location'}
      </Button>
    </div>
  )
}
