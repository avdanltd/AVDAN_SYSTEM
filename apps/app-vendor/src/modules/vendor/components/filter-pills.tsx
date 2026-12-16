import { Pressable, StyleSheet, View } from 'react-native'
import { Txt, useDesign } from '@avdan/mobile'

export interface PillOption<T extends string> {
  value: T
  label: string
  count?: number
}

/**
 * Filter pills with counts. They wrap rather than scroll sideways so every option is visible
 * without discovering a hidden swipe.
 */
export function FilterPills<T extends string>({
  options,
  value,
  onChange,
}: {
  options: PillOption<T>[]
  value: T
  onChange: (v: T) => void
}) {
  const { t, touch } = useDesign()
  return (
    <View style={styles.wrap} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value
        const label = o.count === undefined ? o.label : `${o.label}, ${o.count}`
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={[
              styles.pill,
              { minHeight: touch, borderColor: on ? t.blue : t.line, backgroundColor: on ? t.faint : t.bg },
            ]}
          >
            <Txt bold={on} style={{ fontSize: 13, color: on ? t.blue : t.ink }}>{o.label}</Txt>
            {o.count === undefined ? null : (
              <View style={[styles.count, { backgroundColor: on ? t.primary : t.soft }]}>
                <Txt bold style={{ fontSize: 11, lineHeight: 14, color: on ? '#ffffff' : t.muted }}>{String(o.count)}</Txt>
              </View>
            )}
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 13, borderWidth: 1, paddingHorizontal: 13 },
  count: { minWidth: 20, height: 20, borderRadius: 10, paddingHorizontal: 5, alignItems: 'center', justifyContent: 'center' },
})
