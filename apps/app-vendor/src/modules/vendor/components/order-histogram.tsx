import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { ORDER_GROUP_COLORS, bucketLabel, presetRange, type RangePreset } from '@avdan/types'
import { Box, Chip, LinkBtn, Money, Notice, OrderStatsCharts, ShimmerBlock, Txt, formatKobo, useDesign } from '@avdan/mobile'

import { useOrderStats } from '../hooks/use-vendor'

const PRESET_CHOICES: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All time' },
]

const CHART_HEIGHT = 170

/**
 * Orders at a glance: how many in the chosen period, split by where they stand, with a stacked
 * chart by day, week or month. Counts come from the server. Tap a status to narrow the chart to
 * it; "View as table" shows the same numbers as plain rows for screen readers.
 */
export function OrderHistogram() {
  const { t } = useDesign()
  const [preset, setPreset] = useState<RangePreset>('30d')
  const [group, setGroup] = useState('')
  const [table, setTable] = useState(false)

  const range = presetRange(preset)
  const params: Record<string, string> = {}
  if (range.from) params.date_from = range.from
  if (range.to) params.date_to = range.to
  if (group) params.group = group

  const { data, isLoading, isError, refetch } = useOrderStats(params)

  return (
    <Box style={styles.card}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityLabel="Period">
        {PRESET_CHOICES.map((p) => (
          <Chip key={p.value} label={p.label} selected={preset === p.value} onPress={() => setPreset(p.value)} />
        ))}
      </ScrollView>

      {isError ? (
        <View style={{ gap: 8 }}>
          <Notice tone="danger" icon="info">Couldn’t load your order numbers.</Notice>
          <LinkBtn label="Try again" onPress={() => void refetch()} />
        </View>
      ) : (
        <>
          <View style={{ gap: 2 }}>
            <Txt variant="small" color="muted">Orders in this period</Txt>
            {isLoading && !data ? <ShimmerBlock height={34} width={80} /> : <Txt variant="hero" accessibilityLiveRegion="polite">{data?.total ?? 0}</Txt>}
            {data ? <Txt variant="caption" color="muted">{formatKobo(data.value_kobo)} in paid orders (your prices)</Txt> : null}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row} accessibilityLabel="Status">
            {(data?.groups ?? []).map((g) => (
              <Chip
                key={g.key}
                label={`${g.label} ${g.count}`}
                swatch={ORDER_GROUP_COLORS[g.key]}
                selected={group === g.key}
                onPress={() => setGroup(group === g.key ? '' : g.key)}
              />
            ))}
          </ScrollView>

          {isLoading && !data ? (
            <ShimmerBlock height={CHART_HEIGHT} />
          ) : !data || data.total === 0 ? (
            <View style={[styles.empty, { height: 110 }]}>
              <Txt color="muted">No orders in this period.</Txt>
            </View>
          ) : table ? (
            <View accessibilityRole="list" style={{ gap: 2 }}>
              <View style={[styles.tr, { borderBottomColor: t.line }]}>
                <Txt bold variant="small" style={{ flex: 1 }}>{data.bucket === 'month' ? 'Month' : data.bucket === 'week' ? 'Week from' : 'Day'}</Txt>
                <Txt bold variant="small" style={styles.num}>Orders</Txt>
                <Txt bold variant="small" style={styles.val}>Paid value</Txt>
              </View>
              {data.series.map((p) => (
                <View key={p.bucket} style={[styles.tr, { borderBottomColor: t.line }]} accessible accessibilityLabel={`${bucketLabel(p.bucket, data.bucket)}: ${p.total} orders, ${formatKobo(p.value_kobo ?? 0).replace(/₦/g, 'Naira ')}`}>
                  <Txt variant="small" style={{ flex: 1 }}>{bucketLabel(p.bucket, data.bucket)}</Txt>
                  <Txt variant="small" style={styles.num}>{p.total}</Txt>
                  <Money label={formatKobo(p.value_kobo ?? 0)} size={13} />
                </View>
              ))}
            </View>
          ) : (
            <View accessible accessibilityLabel={`Chart of ${data.total} orders. Use View as table for the numbers.`}>
              <OrderStatsCharts data={data} valueLabel="your sales" />
            </View>
          )}

          {data && data.total > 0 ? <LinkBtn label={table ? 'View as chart' : 'View as table'} onPress={() => setTable((v) => !v)} /> : null}
        </>
      )}
    </Box>
  )
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  row: { gap: 8, paddingRight: 12 },
  empty: { alignItems: 'center', justifyContent: 'center' },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 34, borderBottomWidth: 1 },
  num: { width: 52, textAlign: 'right' },
  val: { width: 92, textAlign: 'right' },
});
