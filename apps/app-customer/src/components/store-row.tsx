import { Image, Pressable, StyleSheet, View } from 'react-native'
import { formatVendorLocation } from '@avdan/types'
import { useRouter, type Href } from 'expo-router'
import { Box, Divider, Icon, Pill, Txt, useDesign } from '@avdan/mobile'

import type { Vendor } from '@/modules/shop/types'

/** A store in a list: logo or initials, name, place, score and open state. */
export function StoreRow({ vendor, trailing }: { vendor: Vendor; trailing?: React.ReactNode }) {
  const { t } = useDesign()
  const router = useRouter()
  // A brand with several branches is one row that opens the brand, where a branch is chosen.
  const isBrand = (vendor.branch_count ?? 1) > 1 && Boolean(vendor.business_slug)
  const title = isBrand ? (vendor.business_name ?? vendor.name) : vendor.name
  const where = formatVendorLocation(vendor.city, vendor.state)
  const place = isBrand
    ? ((vendor.branch_places ?? []).join(' · ') || `${vendor.branch_count} branches`)
    : vendor.distance_km != null
      ? `${where ? `${where} · ` : ''}${vendor.distance_km} km away`
      : where
  const href = (isBrand ? `/businesses/${vendor.business_slug}` : `/store/${vendor.slug}`) as Href
  const initials = title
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
          accessibilityLabel={`${title}${place ? `, ${place}` : ''}`}
          onPress={() => router.push(href)}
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
            <Txt variant="title" numberOfLines={2}>{title}</Txt>
            {place ? <Txt variant="small" color="muted" numberOfLines={isBrand ? 2 : 1}>{place}</Txt> : null}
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
          {isBrand ? <Pill label={`${vendor.branch_count} branches`} tone="info" /> : <Pill label={closed ? 'Closed' : 'Open'} tone={closed ? 'danger' : 'ok'} />}
        </View>
      </View>
    </Box>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 48, height: 48, borderRadius: 15, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
})
