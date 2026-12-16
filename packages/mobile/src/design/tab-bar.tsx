import { Pressable, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useDesign } from './context'
import { Icon, type IconName } from './icon'
import { Txt } from './text'

export interface DesignTab {
  key: string
  label: string
  icon: IconName
  /** Count shown in the badge; hidden when 0, capped at 99+. */
  count?: number
}

/** Five-tab bar. The router owns navigation; this only renders and reports taps. */
export function DesignTabBar({ tabs, activeKey, onTab, onLongPress }: { tabs: DesignTab[]; activeKey: string; onTab: (key: string) => void; onLongPress?: (key: string) => void }) {
  const { t, android } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.bar, { backgroundColor: t.bg, borderTopColor: t.line, paddingBottom: insets.bottom }]} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const selected = tab.key === activeKey
        const color = selected ? t.blue : t.muted
        const n = tab.count ?? 0
        return (
          <Pressable
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={n > 0 ? `${tab.label}, ${n} ${n === 1 ? 'item' : 'items'}` : tab.label}
            onPress={() => onTab(tab.key)}
            onLongPress={() => onLongPress?.(tab.key)}
            style={[styles.tab, { minHeight: android ? 58 : 52 }]}
          >
            <View key={selected ? 'on' : 'off'} style={[styles.iconWrap, { backgroundColor: selected ? t.faint : 'transparent', minWidth: android && selected ? 58 : 34 }]}>
              <Icon name={tab.icon} size={22} color={color} />
              {n > 0 ? (
                <View style={[styles.badge, { backgroundColor: t.primary, borderColor: t.bg }]}>
                  <Txt bold maxFontSizeMultiplier={1.2} style={{ color: '#fff', fontSize: 10, lineHeight: 13 }}>{n > 99 ? '99+' : String(n)}</Txt>
                </View>
              ) : null}
            </View>
            <Txt bold maxFontSizeMultiplier={1.25} style={{ color, fontSize: android ? 12 : 11.5, lineHeight: 15, marginTop: 2, textAlign: 'center' }}>{tab.label}</Txt>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 6, paddingHorizontal: 7 },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  iconWrap: { minHeight: 28, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -5, right: -6, minWidth: 19, height: 19, borderRadius: 10, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
})
