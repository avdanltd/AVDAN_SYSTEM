import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { presetRange, type RangePreset } from '@avdan/types'
import { Box, Btn, Chip, LinkBtn, Notice, Sheet, ShimmerBlock, Txt, formatKobo } from '@avdan/mobile'

import { useOrderStats } from '../hooks/use-vendor'
import { CHART_SERIES_LABELS } from '../lib/chart-colors'
import { DateField, isoToDate } from './date-field'
import { OrderChart, OrderTable } from './order-chart'

const PRESET_CHOICES: { value: RangePreset; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: 'month', label: 'This month' },
  { value: 'all', label: 'All' },
  { value: 'custom', label: 'Custom' },
]

/**
 * Orders at a glance (handoff screens 021-033): pick a period (or custom dates), optionally
 * narrow to one status group, read the selected series' total and a bar chart by day, week or
 * month. Counts come from the server. "View as table" shows the same numbers as plain rows.
 */
export function OrderHistogram() {
  const [preset, setPreset] = useState<RangePreset>('7d')
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(null)
  const [group, setGroup] = useState('')
  const [table, setTable] = useState(false)
  const [dialog, setDialog] = useState(false)
  const [draftFrom, setDraftFrom] = useState('')
  const [draftTo, setDraftTo] = useState('')

  const range = preset === 'custom' && custom ? custom : presetRange(preset)
  const params: Record<string, string> = {}
  if (range.from) params.date_from = range.from
  if (range.to) params.date_to = range.to
  if (group) params.group = group

  const { data, isLoading, isError, refetch } = useOrderStats(params)

  const openCustom = () => {
    setDraftFrom(custom?.from ?? '')
    setDraftTo(custom?.to ?? '')
    setDialog(true)
  }
  const bad = draftFrom !== '' && draftTo !== '' && draftFrom > draftTo
  const canApply = !!isoToDate(draftFrom) && !!isoToDate(draftTo) && !bad
  const apply = () => {
    if (!canApply) return
    setCustom({ from: draftFrom, to: draftTo })
    setPreset('custom')
    setDialog(false)
  }
  const choose = (value: RangePreset) => {
    if (value === 'custom') openCustom()
    else setPreset(value)
  }

  const seriesKey = group || 'all'
  const seriesLabel = CHART_SERIES_LABELS[seriesKey] ?? 'Orders'

  return (
    <Box style={styles.card}>
      <View style={styles.wrap} accessibilityLabel="Period">
        {PRESET_CHOICES.map((p) => (
          <Chip
            key={p.value}
            label={p.value === 'custom' && preset === 'custom' && custom ? `${custom.from} to ${custom.to}` : p.label}
            selected={preset === p.value}
            onPress={() => choose(p.value)}
          />
        ))}
      </View>

      {isError ? (
        <View style={{ gap: 8 }}>
          <Notice tone="danger" icon="info">Couldn’t load your order numbers.</Notice>
          <LinkBtn label="Try again" onPress={() => void refetch()} />
        </View>
      ) : (
        <>
          <View style={{ gap: 2 }}>
            <Txt variant="small" color="muted">{seriesLabel}</Txt>
            {isLoading && !data ? <ShimmerBlock height={34} width={80} /> : <Txt variant="hero" accessibilityLiveRegion="polite">{data?.total ?? 0}</Txt>}
            {data ? <Txt variant="caption" color="muted">{formatKobo(data.value_kobo)} in paid orders (your prices)</Txt> : null}
          </View>

          {isLoading && !data ? (
            <ShimmerBlock height={190} />
          ) : !data || data.series.length === 0 || (data.total === 0 && !group && data.groups.every((g) => g.count === 0)) ? (
            <View style={[styles.empty, { height: 110 }]}>
              <Txt color="muted">No orders in this period.</Txt>
            </View>
          ) : table ? (
            <OrderTable data={data} />
          ) : (
            <View accessible accessibilityLabel={`Chart of ${data.total} ${seriesLabel.toLowerCase()}. Use View as table for the numbers.`}>
              <OrderChart data={data} groupKey={group} />
            </View>
          )}

          <View style={styles.wrap} accessibilityLabel="Status">
            {(data?.groups ?? []).map((g) => (
              <Chip
                key={g.key}
                label={CHART_SERIES_LABELS[g.key] ?? g.label}
                accessibilityLabel={`${CHART_SERIES_LABELS[g.key] ?? g.label}, ${g.count}`}
                selected={group === g.key}
                onPress={() => setGroup(group === g.key ? '' : g.key)}
              />
            ))}
          </View>

          {data && data.series.length > 0 ? <LinkBtn label={table ? 'View as chart' : 'View as table'} onPress={() => setTable((v) => !v)} /> : null}
        </>
      )}

      <Sheet visible={dialog} title="Choose dates" onClose={() => setDialog(false)}>
        <DateField label="Start date" value={draftFrom} maximumDate={new Date()} onChange={setDraftFrom} />
        <DateField label="End date" value={draftTo} maximumDate={new Date()} onChange={setDraftTo} />
        {bad ? <Txt color="red" variant="small" accessibilityLiveRegion="polite">The start date must be before the end date.</Txt> : null}
        <Btn label="Apply dates" disabled={!canApply} onPress={apply} />
      </Sheet>
    </Box>
  )
}

const styles = StyleSheet.create({
  card: { gap: 14 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  empty: { alignItems: 'center', justifyContent: 'center' },
})
