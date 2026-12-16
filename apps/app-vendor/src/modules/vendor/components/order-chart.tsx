import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg'
import { bucketLabel } from '@avdan/types'
import { Btn, Txt, designFont, useDesign, useTheme } from '@avdan/mobile'

import type { OrderStats } from '@avdan/types'
import { seriesColor } from '../lib/chart-colors'

const HEIGHT = 168
const M = { l: 28, r: 4, t: 8, b: 24 }

/** 0..max in at most ~4 whole-number steps, so grid lines land on readable numbers. */
function niceTicks(max: number): number[] {
  const step = Math.max(1, Math.ceil(max / 4))
  const top = Math.ceil(max / step) * step
  const out: number[] = []
  for (let v = 0; v <= top; v += step) out.push(v)
  return out
}

/**
 * The Home orders chart, built on the vendor design system: DM Sans, one selected series in its
 * semantic group colour (a different palette per theme), labelled periods, and Previous/Next
 * steppers for the highlighted period so it works without pinch or precise taps. The same
 * numbers are available as a table ("View as table", see `OrderTable`).
 */
export function OrderChart({ data, groupKey }: { data: OrderStats; groupKey: string }) {
  const { t } = useDesign()
  const { isDark } = useTheme()
  const [width, setWidth] = useState(0)
  const series = data.series
  const [picked, setPicked] = useState<number | null>(null)

  // A new period or series invalidates the highlighted bar.
  useEffect(() => setPicked(null), [data.date_from, data.date_to, groupKey])

  const color = seriesColor(groupKey || 'all', isDark)
  const innerW = Math.max(width - M.l - M.r, 1)
  const innerH = HEIGHT - M.t - M.b
  const ticks = niceTicks(Math.max(1, ...series.map((p) => p.total)))
  const yMax = ticks[ticks.length - 1] ?? 1
  const slot = innerW / Math.max(series.length, 1)
  const bw = Math.min(34, slot * 0.7)
  const y = (v: number) => M.t + innerH - (v / yMax) * innerH
  const labelEvery = Math.max(1, Math.ceil(series.length / 6))

  const current = picked != null ? series[picked] : null
  const step = (dir: -1 | 1) => {
    const base = picked ?? (dir === 1 ? -1 : series.length)
    const next = Math.min(Math.max(base + dir, 0), series.length - 1)
    setPicked(next)
  }

  return (
    <View style={{ gap: 10 }}>
      <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {ticks.map((v) => (
              <G key={v}>
                <Line x1={M.l} x2={width - M.r} y1={y(v)} y2={y(v)} stroke={t.line} strokeWidth={1} strokeDasharray={v === 0 ? undefined : '3 3'} />
                <SvgText x={M.l - 6} y={y(v) + 3.5} fontSize={10} fontFamily={designFont.regular} fill={t.muted} textAnchor="end">{v}</SvgText>
              </G>
            ))}
            {series.map((p, i) => {
              const x = M.l + slot * i + (slot - bw) / 2
              const h = y(0) - y(p.total)
              return (
                <G key={p.bucket} opacity={picked == null || picked === i ? 1 : 0.4}>
                  {p.total > 0 ? <Rect x={x} y={y(p.total)} width={bw} height={Math.max(h, 2)} rx={3} fill={color} /> : null}
                  <Rect x={M.l + slot * i} y={M.t} width={slot} height={innerH} fill="transparent" onPress={() => setPicked(picked === i ? null : i)} />
                  {i % labelEvery === 0 ? (
                    <SvgText x={M.l + slot * i + slot / 2} y={HEIGHT - 7} fontSize={10} fontFamily={designFont.regular} fill={t.muted} textAnchor="middle">
                      {bucketLabel(p.bucket, data.bucket)}
                    </SvgText>
                  ) : null}
                </G>
              )
            })}
          </Svg>
        ) : (
          <View style={{ height: HEIGHT }} />
        )}
      </View>

      <View style={styles.stepper}>
        <Btn label="Previous" small variant="secondary" icon="left" disabled={picked === 0 || series.length === 0} onPress={() => step(-1)} />
        <View style={{ flex: 1, alignItems: 'center' }} accessibilityLiveRegion="polite">
          {current ? (
            <Txt bold style={{ fontSize: 14, textAlign: 'center' }}>
              {bucketLabel(current.bucket, data.bucket)}: {current.total} {current.total === 1 ? 'order' : 'orders'}
            </Txt>
          ) : (
            <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>Tap a bar, or step through the periods</Txt>
          )}
        </View>
        <Btn label="Next" small variant="secondary" iconRight="right" disabled={picked === series.length - 1 || series.length === 0} onPress={() => step(1)} />
      </View>
    </View>
  )
}

/** The accessible alternative to the chart: the same periods as plain rows. */
export function OrderTable({ data }: { data: OrderStats }) {
  const { t } = useDesign()
  const head = data.bucket === 'month' ? 'Month' : data.bucket === 'week' ? 'Week from' : 'Day'
  return (
    <View accessibilityRole="list" style={{ gap: 2 }}>
      <View style={[styles.tr, { borderBottomColor: t.line }]}>
        <Txt bold variant="small" style={{ flex: 1 }}>{head}</Txt>
        <Txt bold variant="small" style={styles.num}>Orders</Txt>
      </View>
      {data.series.map((p) => (
        <View
          key={p.bucket}
          accessible
          accessibilityLabel={`${bucketLabel(p.bucket, data.bucket)}: ${p.total} ${p.total === 1 ? 'order' : 'orders'}`}
          style={[styles.tr, { borderBottomColor: t.line }]}
        >
          <Txt variant="small" style={{ flex: 1 }}>{bucketLabel(p.bucket, data.bucket)}</Txt>
          <Txt variant="small" style={styles.num}>{p.total}</Txt>
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tr: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36, borderBottomWidth: 1 },
  num: { width: 64, textAlign: 'right' },
})
