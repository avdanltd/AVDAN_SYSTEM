import { Pressable, StyleSheet, View } from 'react-native'
import { Box, Icon, Txt, useDesign, useTheme, type IconName, type ThemePreference } from '@avdan/mobile'

import { ScreenFrame } from '@/components/screen-frame'

const OPTIONS: { key: ThemePreference; label: string; description: string; icon: IconName }[] = [
  { key: 'light', label: 'Light', description: 'Always use light mode', icon: 'sun' },
  { key: 'dark', label: 'Dark', description: 'Always use dark mode', icon: 'moon' },
  { key: 'system', label: 'System', description: 'Follow device settings', icon: 'screen' },
]

export function Appearance() {
  const { t } = useDesign()
  const { preference, setPreference } = useTheme()

  return (
    <ScreenFrame title="Appearance">
      <Txt variant="small" color="muted">Choose how the app looks on this device.</Txt>
      <Box style={{ paddingVertical: 2, paddingHorizontal: 13 }}>
        {OPTIONS.map((option, i) => {
          const selected = preference === option.key
          return (
            <Pressable
              key={option.key}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${option.label}. ${option.description}`}
              onPress={() => setPreference(option.key)}
              style={[styles.row, i < OPTIONS.length - 1 && { borderBottomWidth: 1, borderBottomColor: t.line }]}
            >
              <View style={[styles.icon, { backgroundColor: t.soft }]}>
                <Icon name={option.icon} size={18} color={t.muted} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt bold>{option.label}</Txt>
                <Txt variant="caption" color="muted">{option.description}</Txt>
              </View>
              <View style={[styles.radio, { borderColor: selected ? t.primary : t.line, borderWidth: selected ? 6 : 2 }]} />
            </Pressable>
          )
        })}
      </Box>
    </ScreenFrame>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 66 },
  icon: { width: 34, height: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  radio: { width: 20, height: 20, borderRadius: 10 },
})
