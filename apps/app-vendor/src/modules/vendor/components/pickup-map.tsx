import { Platform, StyleSheet, View } from 'react-native'
import Constants, { ExecutionEnvironment } from 'expo-constants'
import MapView, { Marker } from 'react-native-maps'
import { Icon, Txt, useDesign } from '@avdan/mobile'

// Same rule as the rider app's map: Android's Google Maps SDK throws without a build-time key,
// but Expo Go ships its own, and iOS uses Apple Maps. Without a map, a coordinates card shows.
const MAP_AVAILABLE =
  Platform.OS !== 'android' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.expoConfig?.extra?.hasAndroidMapsKey === true

const DELTA = 0.005

/**
 * Read-only preview of the saved pickup pin. No pin yet: a prompt. No map available in this
 * build: the coordinates card (the pin is still saved and shown as text).
 */
export function PickupMap({ lat, lng }: { lat: number | null; lng: number | null }) {
  const { t } = useDesign()
  const has = lat != null && lng != null

  if (!has) {
    return (
      <View style={[styles.box, { backgroundColor: t.soft }]}>
        <Icon name="locate" size={34} color={t.muted} />
      </View>
    )
  }

  if (!MAP_AVAILABLE) {
    return (
      <View style={[styles.box, { backgroundColor: t.soft, gap: 6 }]} accessibilityLabel={`Pickup pin at ${lat.toFixed(5)}, ${lng.toFixed(5)}`}>
        <Icon name="pin" size={30} color={t.green} />
        <Txt bold>{lat.toFixed(5)}, {lng.toFixed(5)}</Txt>
      </View>
    )
  }

  return (
    <View style={[styles.box, { backgroundColor: t.soft, height: 160, overflow: 'hidden' }]} accessibilityLabel={`Map of your pickup pin at ${lat.toFixed(5)}, ${lng.toFixed(5)}`}>
      <MapView
        style={StyleSheet.absoluteFill}
        region={{ latitude: lat, longitude: lng, latitudeDelta: DELTA, longitudeDelta: DELTA }}
        scrollEnabled={false}
        zoomEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        toolbarEnabled={false}
        importantForAccessibility="no-hide-descendants"
      >
        <Marker coordinate={{ latitude: lat, longitude: lng }} />
      </MapView>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { minHeight: 96, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
})
