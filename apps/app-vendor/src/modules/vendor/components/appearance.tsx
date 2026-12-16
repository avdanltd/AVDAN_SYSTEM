import { Pressable, StyleSheet, View } from 'react-native'
import { Bubble, Icon, Txt, useDesign, useTheme, type IconName, type ThemePreference } from '@avdan/mobile'

import { ProfileFrame } from './profile-kit'

const OPTIONS: { key: ThemePreference; label: string; description: string; icon: IconName }[] = [
  { key: 'system', label: 'System', description: 'Match this phone’s setting', icon: 'screen' },
  { key: 'light', label: 'Light', description: 'Always use light mode', icon: 'sun' },
  { key: 'dark', label: 'Dark', description: 'Always use dark mode', icon: 'moon' },
]

/** Light, Dark or System. The choice is saved on this device only and applies at once. */
export function Appearance() {
  const { t } = useDesign()
  const { preference, setPreference } = useTheme()

  return (
    <ProfileFrame title="Appearance">
      <Txt color="muted">Choose how AVDAN Vendor looks on this device.</Txt>
      <View accessibilityRole="radiogroup" style={{ gap: 12 }}>
        {OPTIONS.map((opt) => {
          const selected = preference === opt.key
          return (
            <Pressable
              key={opt.key}
              accessibilityRole="radio"
              accessibilityLabel={`${opt.label}. ${opt.description}`}
              accessibilityState={{ selected, checked: selected }}
              onPress={() => setPreference(opt.key)}
              style={[styles.option, { borderColor: selected ? t.blue : t.line, backgroundColor: selected ? t.faint : t.bg }]}
            >
              <Bubble icon={opt.icon} tone={selected ? 'bg' : 'faint'} />
              <View style={{ flex: 1 }}>
                <Txt bold variant="title" style={{ fontSize: 16 }}>{opt.label}</Txt>
                <Txt variant="small" color="muted">{opt.description}</Txt>
              </View>
              {selected ? <Icon name="check" size={21} color={t.blue} /> : null}
            </Pressable>
          )
        })}
      </View>
      <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>Your choice is saved on this device only.</Txt>
    </ProfileFrame>
  )
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 18, padding: 14, minHeight: 72 },
})
