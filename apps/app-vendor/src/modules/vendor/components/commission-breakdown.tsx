import { StyleSheet, Text, View } from 'react-native'
import { fonts, formatKobo, radius, spacing, useTheme } from '@avdan/mobile'

/** What a commission sale pays out, shown before the vendor saves. */
export function CommissionBreakdown({ priceKobo, percent }: { priceKobo: number; percent: number | null }) {
  const { colors } = useTheme()
  if (percent === null) {
    return <Text style={[styles.note, { color: colors.mutedForeground }]}>Choose a category to see the commission.</Text>
  }
  // The same rounding as the API: AVDAN's cut is rounded down to the kobo.
  const cut = Math.floor((priceKobo * percent) / 100)
  const rows: [string, number, boolean][] = [
    ['Customer pays', priceKobo, false],
    [`You receive (${100 - percent}%)`, priceKobo - cut, true],
    [`AVDAN takes (${percent}%)`, cut, false],
  ]
  return (
    <View style={[styles.box, { backgroundColor: colors.muted, borderColor: colors.border }]}>
      {rows.map(([label, value, mine]) => (
        <View key={label} style={styles.row}>
          <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
          <Text style={[styles.value, { color: mine ? colors.success : colors.foreground }]}>{formatKobo(value)}</Text>
        </View>
      ))}
      <Text style={[styles.note, { color: colors.mutedForeground }]}>
        The set commission for this category is {percent}%. AVDAN reviews the product before customers see it.
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  label: { fontFamily: fonts.sans, fontSize: 14 },
  value: { fontFamily: fonts.sansSemiBold, fontSize: 14 },
  note: { fontFamily: fonts.sans, fontSize: 12.5, marginTop: spacing.xs },
})
