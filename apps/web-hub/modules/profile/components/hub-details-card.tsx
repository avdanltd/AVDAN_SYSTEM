'use client'

import { useEffect, useState } from 'react'
import { LocateFixed } from 'lucide-react'

import { AddressFields, Button, Input, Label, Notice, Panel, Skeleton, StateView, Textarea, toast, useOnline } from '@avdan/ui'
import { addressFromApi, addressProblem, EMPTY_ADDRESS, type AddressValue } from '@avdan/types'

import { HubGateView } from '@/modules/hub/components/hub-gate'
import { hubGate } from '@/modules/hub/lib/hub-errors'
import { useMyHub, useUpdateMyHub } from '../hooks/use-my-hub'

/** A typed coordinate: `null` for empty, `undefined` for something out of range. */
function coordinate(text: string, limit: number): number | null | undefined {
  if (!text.trim()) return null
  const n = Number(text)
  return Number.isFinite(n) && Math.abs(n) <= limit ? n : undefined
}

/** The hub fills in where it is: an address, a free-text description for riders ("blue gate,
 *  beside the pharmacy") and a map position, typed, taken from this device or looked up. */
export function HubDetailsCard() {
  const { data: hub, isLoading, error, refetch } = useMyHub()
  const { mutate: save, isPending } = useUpdateMyHub()
  const online = useOnline()

  const [address, setAddress] = useState<AddressValue>(EMPTY_ADDRESS)
  const [addressError, setAddressError] = useState<string | null>(null)
  const [description, setDescription] = useState('')
  const [lat, setLat] = useState('')
  const [lng, setLng] = useState('')
  const [coordError, setCoordError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)

  useEffect(() => {
    if (!hub) return
    setAddress(addressFromApi(hub))
    setDescription(hub.description ?? '')
    setLat(hub.lat === null ? '' : String(hub.lat))
    setLng(hub.lng === null ? '' : String(hub.lng))
  }, [hub])

  // Only ever on a tap: the browser asks for permission then.
  function shareDeviceLocation() {
    if (!navigator.geolocation) {
      toast.error('This browser cannot share its location. Enter coordinates or the address instead.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6))
        setLng(pos.coords.longitude.toFixed(6))
        setCoordError(null)
        setLocating(false)
      },
      () => {
        setLocating(false)
        toast.error('Could not get your location. Allow location access, or enter coordinates instead.')
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    )
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const problem = addressProblem(address, { requireAll: false })
    setAddressError(problem)
    const la = coordinate(lat, 90)
    const ln = coordinate(lng, 180)
    const badCoords =
      la === undefined || ln === undefined
        ? 'Latitude must be between −90 and 90, longitude between −180 and 180.'
        : (la === null) !== (ln === null)
          ? 'Enter both latitude and longitude, or neither.'
          : null
    setCoordError(badCoords)
    if (problem || badCoords) return

    save({
      ...(address.street.trim()
        ? {
            street: address.street.trim(),
            city: address.city.trim(),
            state: address.state,
            lga: address.lga,
            landmark: address.landmark.trim() || undefined,
          }
        : {}),
      description: description.trim(),
      // Only send coordinates that changed; otherwise the address is looked up on the server.
      ...(typeof la === 'number' && typeof ln === 'number' && (la !== hub?.lat || ln !== hub?.lng) ? { lat: la, lng: ln } : {}),
    })
  }

  if (isLoading) return <Skeleton className="h-96 w-full rounded-2xl" />
  if (!hub) {
    const kind = hubGate(error)
    return kind ? (
      <HubGateView kind={kind} />
    ) : (
      <StateView art="error" title="Could not load your hub" message="Check your connection and try again." action={{ label: 'Try again', onClick: () => void refetch() }} />
    )
  }

  return (
    <Panel>
      <h2 className="text-lg font-bold">Hub location</h2>
      <p className="mb-4 text-[13px] text-muted-foreground">{hub.name} · Where riders and the AVDAN team can find it.</p>
      <form onSubmit={handleSubmit} noValidate className="space-y-4 [&_button[role=combobox]]:h-11 [&_input]:h-11">
        {hub.address && !hub.street && (
          <Notice tone="gold">Saved address: {hub.address}. Please re-enter it in the boxes below.</Notice>
        )}
        <AddressFields value={address} onChange={setAddress} disabled={isPending} idPrefix="hub" />
        {addressError && <p role="alert" className="text-sm font-bold text-destructive">{addressError}</p>}
        <div className="space-y-1.5">
          <Label htmlFor="hub-description">Description</Label>
          <Textarea
            id="hub-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            maxLength={1000}
            placeholder="Directions for riders, e.g. blue gate beside the pharmacy"
          />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="hub-lat">Latitude (optional)</Label>
            <Input id="hub-lat" inputMode="decimal" value={lat} disabled={isPending} onChange={(e) => setLat(e.target.value)} aria-invalid={coordError ? true : undefined} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="hub-lng">Longitude (optional)</Label>
            <Input id="hub-lng" inputMode="decimal" value={lng} disabled={isPending} onChange={(e) => setLng(e.target.value)} aria-invalid={coordError ? true : undefined} />
          </div>
        </div>
        {coordError && <p role="alert" className="text-sm font-bold text-destructive">{coordError}</p>}
        {!lat && !lng && <p className="text-xs text-muted-foreground">No map position yet. It is looked up from the address when you save.</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" className="min-h-11 font-bold" onClick={shareDeviceLocation} disabled={locating || isPending}>
            <LocateFixed aria-hidden />
            {locating ? 'Locating…' : 'Use my current location'}
          </Button>
          <Button type="submit" className="min-h-11 font-bold" disabled={isPending || !online}>
            {isPending ? 'Saving…' : 'Save hub details'}
          </Button>
        </div>
      </form>
    </Panel>
  )
}
