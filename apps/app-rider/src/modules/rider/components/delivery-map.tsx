import { useEffect, useMemo, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import MapView, { Marker, Polyline, type Region } from 'react-native-maps'
import { Icon, MAPS_AVAILABLE, Txt, useDesign } from '@avdan/mobile'

import type { LiveLocation } from '../hooks/use-live-location'
import { fetchRoadRoute, haversineKm, REFETCH_DISTANCE_KM, type RoutePoint } from '../lib/road-route'

interface DeliveryMapProps {
  rider: LiveLocation | null
  destination: { lat: number; lng: number; label: string } | null
}

const MAP_HEIGHT = 190
// Padding around the two points so neither marker sits flush against the card edge.
const REGION_PADDING_FACTOR = 1.8
const MIN_DELTA = 0.01

function regionFor(rider: LiveLocation, destination: { lat: number; lng: number }): Region {
  const latitude = (rider.lat + destination.lat) / 2
  const longitude = (rider.lng + destination.lng) / 2
  const latitudeDelta = Math.max(Math.abs(rider.lat - destination.lat) * REGION_PADDING_FACTOR, MIN_DELTA)
  const longitudeDelta = Math.max(Math.abs(rider.lng - destination.lng) * REGION_PADDING_FACTOR, MIN_DELTA)
  return { latitude, longitude, latitudeDelta, longitudeDelta }
}

/** Compact stand-in when there is no position, or this build cannot mount a map. */
function MapFallback({ title, text }: { title: string; text: string }) {
  const { t } = useDesign()
  return (
    <View accessible accessibilityLabel={`${title}. ${text}`} style={[styles.fallback, { backgroundColor: t.soft, borderColor: t.line }]}>
      <View style={[styles.tile, { backgroundColor: t.bg }]}><Icon name="pin" size={20} color={t.blue} /></View>
      <View style={{ flex: 1 }}>
        <Txt bold style={{ fontSize: 14 }}>{title}</Txt>
        <Txt variant="caption" color="muted">{text}</Txt>
      </View>
    </View>
  )
}

/**
 * The rider's own position, the current destination and the line between them. The line is the road
 * route from our API when it answers, otherwise a dashed straight line labelled as such. The
 * "Open in Maps" button beside it stays the way to get turn-by-turn directions.
 */
export function DeliveryMap({ rider, destination }: DeliveryMapProps) {
  const { t } = useDesign()

  const [routePoints, setRoutePoints] = useState<RoutePoint[] | null>(null)
  const lastFetchRef = useRef<{ rider: RoutePoint; destination: RoutePoint } | null>(null)
  const requestIdRef = useRef(0)

  const region = useMemo(() => (rider && destination ? regionFor(rider, destination) : null), [rider, destination])
  const distanceKm = rider && destination ? haversineKm(rider, destination) : null

  useEffect(() => {
    if (!rider || !destination || !MAPS_AVAILABLE) {
      setRoutePoints(null)
      lastFetchRef.current = null
      return
    }

    const last = lastFetchRef.current
    const destinationChanged = !last || last.destination.lat !== destination.lat || last.destination.lng !== destination.lng
    const movedEnough = !last || haversineKm(last.rider, rider) >= REFETCH_DISTANCE_KM
    if (!destinationChanged && !movedEnough) return

    const requestId = ++requestIdRef.current
    lastFetchRef.current = { rider, destination }
    void fetchRoadRoute(rider, destination).then((points) => {
      // Ignore stale responses from a superseded request (e.g. destination changed mid-flight).
      if (requestId === requestIdRef.current) setRoutePoints(points)
    })
  }, [rider, destination])

  if (!destination) return null
  if (!rider || !region || distanceKm === null) {
    return <MapFallback title="Distance unavailable" text="Your location is not available yet." />
  }
  if (!MAPS_AVAILABLE) {
    return <MapFallback title={`${distanceKm.toFixed(1)} km away`} text="Straight-line distance · live map unavailable" />
  }

  return (
    <View style={styles.wrap}>
      <View style={[styles.mapCard, { borderColor: t.line }]}>
        <MapView style={styles.map} region={region} rotateEnabled={false} pitchEnabled={false} toolbarEnabled={false}>
          <Marker coordinate={{ latitude: rider.lat, longitude: rider.lng }} title="You" anchor={{ x: 0.5, y: 0.5 }}>
            <View style={[styles.riderDot, { backgroundColor: t.primary }]} />
          </Marker>
          <Marker coordinate={{ latitude: destination.lat, longitude: destination.lng }} title={destination.label}>
            <View style={[styles.destPin, { backgroundColor: t.primary }]}>
              <Icon name="pin" size={16} color="#ffffff" />
            </View>
          </Marker>
          <Polyline
            coordinates={(routePoints ?? [rider, destination]).map((p) => ({ latitude: p.lat, longitude: p.lng }))}
            strokeColor={t.primary}
            strokeWidth={2.5}
            lineDashPattern={routePoints ? undefined : [8, 6]}
          />
        </MapView>
      </View>
      <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>
        {routePoints
          ? `${distanceKm.toFixed(1)} km straight line · route ignores live traffic`
          : `${distanceKm.toFixed(1)} km away (straight line, not a route)`}
      </Txt>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  mapCard: { height: MAP_HEIGHT, borderRadius: 14, overflow: 'hidden', borderWidth: 1 },
  map: { flex: 1 },
  fallback: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, padding: 12, minHeight: 74 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  riderDot: { width: 18, height: 18, borderRadius: 9, borderWidth: 3, borderColor: '#ffffff' },
  destPin: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: '#ffffff', alignItems: 'center', justifyContent: 'center' },
})
