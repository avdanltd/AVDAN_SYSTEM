import { Pressable, StyleSheet, Text, View } from 'react-native'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'

/** The parts of a product the customer's size, unit and colour choice depends on. */
export interface OptionStock {
  sizes?: string[]
  colors?: string[]
  /** Units left per size, when the product counts them per size. */
  size_stock?: Record<string, number>
  /** Units left per "size|colour", when the product has colours. */
  variant_stock?: Record<string, number>
}

const variantKey = (size: string | null, color: string | null) => `${size ?? ''}|${color ?? ''}`

/**
 * Units of the current choice. A part not chosen yet counts every option for it, so a size is
 * sold out only when it is in every colour, and the other way round. Undefined = not counted.
 */
export function unitsLeft(p: OptionStock, size: string | null, color: string | null): number | undefined {
  const colors = p.colors ?? []
  if (colors.length === 0) return size && p.size_stock ? p.size_stock[size] : undefined
  const sizes = p.sizes ?? []
  const sizeOptions = sizes.length ? (size ? [size] : sizes) : [null]
  const colorOptions = color ? [color] : colors
  let total = 0
  for (const s of sizeOptions) for (const c of colorOptions) total += p.variant_stock?.[variantKey(s, c)] ?? 0
  return total
}

/** Plain sizes (42, XL) read "Choose your size"; units (5KG, 2L) read "Choose an option". */
export function optionLabel(sizes: string[]): 'size' | 'option' {
  return sizes.every((s) => /^(\d+(\.\d+)?|UK \d+(\.\d+)?|X{0,3}[SL]|M|[45]XL)$/.test(s)) ? 'size' : 'option'
}

/** True when sizes or units are priced differently, so a card reads "From ₦x". */
export function hasPriceRange(p: {
  size_prices?: Record<string, { price_kobo: number }>
}): boolean {
  return new Set(Object.values(p.size_prices ?? {}).map((o) => o.price_kobo)).size > 1
}

/** Why the customer can't add yet, or null when every needed choice is made. */
export function missingChoice(p: OptionStock, size: string | null, color: string | null): string | null {
  if ((p.sizes?.length ?? 0) > 0 && !size) return `Choose your ${optionLabel(p.sizes ?? [])} first`
  if ((p.colors?.length ?? 0) > 0 && !color) return 'Choose a colour first'
  return null
}

function Chips({
  name,
  options,
  value,
  onChange,
  soldOut,
  alert,
}: {
  name: string
  options: string[]
  value: string | null
  onChange: (v: string) => void
  soldOut: (v: string) => boolean
  alert: boolean
}) {
  const { colors } = useTheme()
  return (
    <View style={styles.row} accessibilityRole="radiogroup">
      {options.map((o) => {
        const out = soldOut(o)
        const on = value === o
        return (
          <Pressable
            key={o}
            disabled={out}
            onPress={() => onChange(o)}
            accessibilityRole="radio"
            accessibilityLabel={out ? `${name} ${o}, sold out` : `${name} ${o}`}
            accessibilityState={{ selected: on, disabled: out }}
            style={[
              styles.box,
              {
                borderColor: on ? colors.primary : alert && !value ? colors.destructive : colors.border,
                backgroundColor: on ? colors.primary : colors.background,
              },
              out && styles.soldOut,
            ]}
          >
            <Text
              style={[
                styles.boxText,
                { color: on ? colors.primaryForeground : colors.foreground },
                out && styles.strike,
              ]}
            >
              {o}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** The customer picks a size or unit and a colour, whichever the product offers. */
export function OptionChoice({
  product,
  size,
  color,
  onSize,
  onColor,
  highlight = false,
}: {
  product: OptionStock
  size: string | null
  color: string | null
  onSize: (size: string) => void
  onColor: (color: string) => void
  highlight?: boolean
}) {
  const { colors: theme } = useTheme()
  const sizes = product.sizes ?? []
  const colors = product.colors ?? []
  const kind = optionLabel(sizes)
  const left = unitsLeft(product, size, color)
  const ready = (!sizes.length || size) && (!colors.length || color)
  return (
    <View style={styles.group}>
      {sizes.length > 0 ? (
        <View style={styles.group}>
          <Text style={[styles.label, { color: highlight && !size ? theme.destructive : theme.foreground }]}>
            {size ? `${kind === 'size' ? 'Size' : 'Option'}: ${size}` : `Choose your ${kind}`}
          </Text>
          <Chips
            name={kind === 'size' ? 'Size' : 'Option'}
            options={sizes}
            value={size}
            onChange={onSize}
            soldOut={(s) => unitsLeft(product, s, color) === 0}
            alert={highlight}
          />
        </View>
      ) : null}
      {colors.length > 0 ? (
        <View style={styles.group}>
          <Text style={[styles.label, { color: highlight && !color ? theme.destructive : theme.foreground }]}>
            {color ? `Colour: ${color}` : 'Choose a colour'}
          </Text>
          <Chips
            name="Colour"
            options={colors}
            value={color}
            onChange={onColor}
            soldOut={(c) => unitsLeft(product, size, c) === 0}
            alert={highlight}
          />
        </View>
      ) : null}
      {ready && left !== undefined ? (
        <Text style={[styles.hint, { color: theme.mutedForeground }]}>{left} left</Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  group: { gap: spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  box: { minWidth: 48, minHeight: 44, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  boxText: { fontFamily: fonts.sansSemiBold, fontSize: 13.5 },
  soldOut: { opacity: 0.4 },
  strike: { textDecorationLine: 'line-through' },
  label: { fontFamily: fonts.sansSemiBold, fontSize: 14 },
  hint: { fontFamily: fonts.sans, fontSize: 13 },
})
