import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'

/** Common (EU) shoe sizes offered as ready-made boxes; vendors can add any other. */
const SHOE_SIZES = Array.from({ length: 14 }, (_, i) => String(35 + i))
const SIZE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ./-]{0,7}$/

function SizeBox({
  label,
  selected,
  role,
  onPress,
  alert = false,
}: {
  label: string
  selected: boolean
  role: 'checkbox' | 'radio'
  onPress: () => void
  alert?: boolean
}) {
  const { colors } = useTheme()
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`Size ${label}`}
      style={[
        styles.box,
        {
          backgroundColor: selected ? colors.primary : colors.card,
          borderColor: selected ? colors.primary : alert ? colors.destructive : colors.border,
        },
      ]}
    >
      <Text style={[styles.boxText, { color: selected ? colors.primaryForeground : colors.foreground }]}>
        {selected && role === 'checkbox' ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  )
}

/** The vendor ticks every size in stock, and can add sizes that aren't listed. */
export function SizeChecklist({ value, onChange }: { value: string[]; onChange: (sizes: string[]) => void }) {
  const { colors } = useTheme()
  const [custom, setCustom] = useState('')
  const [error, setError] = useState('')
  const options = [...SHOE_SIZES, ...value.filter((s) => !SHOE_SIZES.includes(s))]

  const toggle = (size: string) =>
    onChange(value.includes(size) ? value.filter((s) => s !== size) : [...value, size])

  const addCustom = () => {
    const size = custom.trim().replace(/\s+/g, ' ').toUpperCase()
    if (!size) return
    if (!SIZE_PATTERN.test(size)) {
      setError('Use something short, like 49 or UK 9.')
      return
    }
    if (!value.includes(size)) onChange([...value, size])
    setCustom('')
    setError('')
  }

  return (
    <View style={styles.group}>
      <Text style={[styles.hint, { color: colors.mutedForeground }]}>
        Tick every size you have. Customers pick one of these. Tap a ticked size to remove it.
      </Text>
      <View style={styles.row}>
        {options.map((size) => (
          <SizeBox key={size} label={size} role="checkbox" selected={value.includes(size)} onPress={() => toggle(size)} />
        ))}
      </View>
      <View style={styles.addRow}>
        <TextInput
          value={custom}
          onChangeText={setCustom}
          onSubmitEditing={addCustom}
          maxLength={8}
          placeholder="Other size, e.g. UK 9"
          placeholderTextColor={colors.subtleForeground}
          autoCapitalize="characters"
          returnKeyType="done"
          style={[styles.input, { color: colors.foreground, borderColor: colors.border, backgroundColor: colors.card }]}
        />
        <Pressable onPress={addCustom} accessibilityRole="button" style={[styles.add, { borderColor: colors.primary }]}>
          <Text style={[styles.boxText, { color: colors.primary }]}>Add size</Text>
        </Pressable>
      </View>
      {error ? <Text style={[styles.hint, { color: colors.destructive }]}>{error}</Text> : null}
    </View>
  )
}

/** The customer picks one of the sizes on offer. */
export function SizeChoice({
  sizes,
  value,
  onChange,
  highlight = false,
}: {
  sizes: string[]
  value: string | null
  onChange: (size: string) => void
  /** Draw attention after the customer tried to add without choosing. */
  highlight?: boolean
}) {
  const { colors } = useTheme()
  const missing = highlight && !value
  return (
    <View style={styles.group}>
      <Text style={[styles.label, { color: missing ? colors.destructive : colors.foreground }]}>
        {value ? `Size: ${value}` : 'Choose your size'}
      </Text>
      <View style={styles.row}>
        {sizes.map((size) => (
          <SizeBox key={size} label={size} role="radio" selected={value === size} alert={missing} onPress={() => onChange(size)} />
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  box: { minWidth: 48, minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  boxText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5 },
  label: { fontFamily: fonts.sansSemiBold, fontSize: 14 },
  hint: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 17 },
  addRow: { flexDirection: 'row', gap: spacing.sm },
  input: { flex: 1, minHeight: 44, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, fontFamily: fonts.sans, fontSize: 14 },
  add: { minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderRadius: radius.md },
})
