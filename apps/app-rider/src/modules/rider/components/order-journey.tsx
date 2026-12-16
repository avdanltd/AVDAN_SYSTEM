import { StyleSheet, View } from 'react-native'
import { Icon, Txt, useDesign } from '@avdan/mobile'

import type { JourneyStep } from '../lib/order-view'

const CAPTION: Record<JourneyStep['state'], string> = {
  done: 'Completed',
  current: 'Current status',
  todo: 'Not yet reached',
  failed: 'Stopped here',
}

/** The status trail. The rider API sends no event log, so no step carries a time. */
export function OrderJourney({ steps }: { steps: JourneyStep[] }) {
  const { t } = useDesign()
  return (
    <View accessibilityRole="list">
      {steps.map((step, i) => {
        const done = step.state === 'done'
        const current = step.state === 'current'
        const failed = step.state === 'failed'
        const fill = done ? t.primary : failed ? t.redbg : current ? t.faint : t.bg
        const border = done || current ? t.primary : failed ? t.red : t.line
        return (
          <View key={step.label} style={styles.row} accessible accessibilityLabel={`${step.label}. ${CAPTION[step.state]}`}>
            <View style={styles.rail}>
              <View style={[styles.dot, { backgroundColor: fill, borderColor: border }]}>
                {done || current || failed ? (
                  <Icon name={failed ? 'x' : 'check'} size={12} color={done ? '#ffffff' : failed ? t.red : t.blue} strokeWidth={2.6} />
                ) : null}
              </View>
              {i < steps.length - 1 ? <View style={[styles.line, { backgroundColor: done ? t.primary : t.line }]} /> : null}
            </View>
            <Txt bold={current || failed} color={current ? 'ink' : failed ? 'red' : 'muted'} style={styles.label}>{step.label}</Txt>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 10 },
  rail: { alignItems: 'center', width: 22 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  line: { width: 2, flex: 1, minHeight: 18 },
  label: { flex: 1, fontSize: 14, lineHeight: 22, paddingBottom: 16 },
})
