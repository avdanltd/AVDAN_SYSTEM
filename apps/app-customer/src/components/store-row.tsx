import { Image, Pressable, StyleSheet, View } from 'react-native'
import { formatVendorLocation } from '@avdan/types'
import { useRouter } from 'expo-router'
import { Box, Divider, Icon, Pill, Txt, useDesign } from '@avdan/mobile'

import type { Vendor } from '@/modules/shop/types'

/** A store in a list: logo or initials, name, place, score and open state. */
export function StoreRow({ vendor, trailing }: { vendor: Vendor; trailing?: React.ReactNode }) {
  const { t } = useDesign()
  const router = useRouter()
  const place = formatVendorLocation(vendor.city, vendor.state)
  const initials = vendor.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
  const closed = vendor.is_open === false
  return (
    <Box>
      <View style={{ gap: 11 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${vendor.name}${place ? `, ${place}` : ''}`}
          onPress={() => router.push(`/store/${vendor.slug}`)}
          style={styles.row}
        >
          <View style={[styles.avatar, { backgroundColor: t.faint }]}>
            {vendor.logo_url ? (
              <Image source={{ uri: vendor.logo_url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
            ) : (
              <Txt bold color="blue" style={{ fontSize: 17 }}>{initials}</Txt>
            )}
          </View>
          <View style={{ flex: 1 }}>
            <Txt variant="title" numberOfLines={2}>{vendor.name}</Txt>
            {place ? <Txt variant="small" color="muted" numberOfLines={1}>{place}</Txt> : null}
          </View>
          {trailing ?? <Icon name="right" size={17} color={t.ink} />}
        </Pressable>
        <Divider />
        <View style={styles.row}>
          <View style={[styles.row, { flex: 1, gap: 4 }]}>
            {(vendor.review_count ?? 0) > 0 ? (
              <>
                <Icon name="star" size={14} color={t.gold} filled />
                <Txt variant="small" color="muted">{(vendor.rating ?? 0).toFixed(1)} ({vendor.review_count})</Txt>
              </>
            ) : (
              <Txt variant="small" color="muted">No reviews yet</Txt>
            )}
          </View>
          <Pill label={closed ? 'Closed' : 'Open'} tone={closed ? 'danger' : 'ok'} />
        </View>
      </View>
    </Box>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
})
