import { StyleSheet, View } from 'react-native'
import { Money, Txt, formatKobo, useDesign } from '@avdan/mobile'

/** What a commission sale pays out, shown before the vendor saves. */
export function CommissionBreakdown({ priceKobo, percent }: { priceKobo: number; percent: number | null }) {
  const { t } = useDesign()
  if (percent === null) {
    return <Txt variant="small" color="muted">Choose a category to see the commission.</Txt>
  }
  // The same rounding as the API: AVDAN's cut is rounded down to the kobo.
  const cut = Math.floor((priceKobo * percent) / 100)
  const rows: [string, number, boolean][] = [
    ['Customer pays', priceKobo, false],
    [`You receive (${100 - percent}%)`, priceKobo - cut, true],
    [`AVDAN takes (${percent}%)`, cut, false],
  ]
  return (
    <View style={[styles.box, { backgroundColor: t.soft, borderColor: t.line }]}>
      {rows.map(([label, value, mine]) => (
        <View key={label} style={styles.row}>
          <Txt style={styles.label}>{label}</Txt>
          <Money label={formatKobo(value)} size={15} color={mine ? 'green' : 'ink'} />
        </View>
      ))}
      <Txt variant="small" color="muted">
        The set commission for this category is {percent}%. AVDAN reviews the product before customers see it.
      </Txt>
    </View>
  )
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderRadius: 14, padding: 13, gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  label: { flex: 1 },
})
