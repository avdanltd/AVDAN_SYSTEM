import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import MapView, { Marker, Polyline, type Region } from 'react-native-maps'
import { Icon, MAPS_AVAILABLE, REFETCH_DISTANCE_KM, fetchRoadRoute, haversineKm, useDesign, type RoutePoint } from '@avdan/mobile'

const PADDING = 1.8
const MIN_DELTA = 0.012

function region(a: RoutePoint, b: RoutePoint | null): Region {
  if (!b) return { latitude: a.lat, longitude: a.lng, latitudeDelta: MIN_DELTA * 2, longitudeDelta: MIN_DELTA * 2 }
  return {
    latitude: (a.lat + b.lat) / 2,
    longitude: (a.lng + b.lng) / 2,
    latitudeDelta: Math.max(Math.abs(a.lat - b.lat) * PADDING, MIN_DELTA),
    longitudeDelta: Math.max(Math.abs(a.lng - b.lng) * PADDING, MIN_DELTA),
  }
}

/**
 * The rider's live position on a map, with the customer's delivery point and, for the last leg, the
 * road route between them. Fills its parent. Phones without a map (an Android build with no key)
 * render nothing and the tracking screen offers an "Open in Maps" link instead. iPhones use Apple
 * Maps (no key needed). The route line is a bonus: if it cannot be fetched the map still works.
 */
export function TrackingMap({
  rider,
  destination,
  stage,
}: {
  rider: RoutePoint
  destination: RoutePoint | null
  stage: string | null
}) {
  const { t } = useDesign()
  const [route, setRoute] = useState<RoutePoint[] | null>(null)
  const last = useRef<RoutePoint | null>(null)
  const request = useRef(0)
  const lastLeg = stage === 'to_customer' && destination !== null

  useEffect(() => {
    if (!lastLeg || !destination) {
      // Nothing to fetch; the line is hidden below and the next last leg fetches afresh.
      last.current = null
      return
    }
    if (last.current && haversineKm(last.current, rider) < REFETCH_DISTANCE_KM) return
    last.current = rider
    const id = ++request.current
    void fetchRoadRoute(rider, destination).then((points) => {
      if (id === request.current) setRoute(points)
    })
  }, [rider, destination, lastLeg])

  const view = useMemo(() => region(rider, destination), [rider, destination])
  if (!MAPS_AVAILABLE) return null

  const line = lastLeg ? route : null

  return (
    <MapView style={StyleSheet.absoluteFill} region={view} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
      <Marker coordinate={{ latitude: rider.lat, longitude: rider.lng }} title="Your rider" anchor={{ x: 0.5, y: 0.5 }}>
        <View style={[styles.rider, { backgroundColor: t.primary, borderColor: '#ffffff' }]}>
          <Icon name="truck" size={15} color="#ffffff" />
        </View>
      </Marker>
      {destination ? (
        <Marker coordinate={{ latitude: destination.lat, longitude: destination.lng }} title="Delivery address">
          <View style={[styles.pin, { backgroundColor: t.gold, borderColor: '#ffffff' }]}>
            <Icon name="pin" size={13} color="#101b33" />
          </View>
        </Marker>
      ) : null}
      {line ? (
        <Polyline coordinates={line.map((p) => ({ latitude: p.lat, longitude: p.lng }))} strokeColor={t.primary} strokeWidth={4} />
      ) : null}
    </MapView>
  )
}

const styles = StyleSheet.create({
  rider: { width: 34, height: 34, borderRadius: 17, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  pin: { width: 28, height: 28, borderRadius: 14, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
})
