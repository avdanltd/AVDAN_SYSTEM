import { Children, type ReactNode } from 'react'
import { Text, type StyleProp, type TextProps, type TextStyle } from 'react-native'

import { useDesign } from './context'
import { designFont, type DesignPalette } from './tokens'

export type TxtVariant = 'largeTitle' | 'hero' | 'section' | 'title' | 'body' | 'small' | 'caption'
export type TxtColor = keyof Pick<DesignPalette, 'ink' | 'muted' | 'blue' | 'red' | 'green' | 'gold' | 'warn' | 'primary'> | 'white'

const SPEC: Record<TxtVariant, { size: number; line: number; spacing: number; bold: boolean }> = {
  largeTitle: { size: 28, line: 31, spacing: -1.3, bold: true },
  hero: { size: 26, line: 29, spacing: -1.2, bold: true },
  section: { size: 21, line: 25, spacing: -0.88, bold: true },
  title: { size: 17, line: 21, spacing: -0.55, bold: true },
  body: { size: 15, line: 21, spacing: -0.18, bold: false },
  small: { size: 13, line: 18, spacing: -0.1, bold: false },
  caption: { size: 12, line: 16, spacing: 0, bold: false },
}

export const NAIRA = '₦'

/** Split text so the naira sign uses the bundled Noto subset (DM Sans has no ₦ glyph). */
export function withNaira(children: ReactNode, bold: boolean): ReactNode {
  const parts = Children.toArray(children)
  if (!parts.some((c) => typeof c === 'string' && c.includes(NAIRA))) return children
  const out: ReactNode[] = []
  parts.forEach((c, i) => {
    if (typeof c !== 'string' || !c.includes(NAIRA)) {
      out.push(c)
      return
    }
    c.split(/(₦)/).filter(Boolean).forEach((s, j) => {
      out.push(
        s === NAIRA ? (
          <Text key={`${i}-${j}`} style={{ fontFamily: bold ? designFont.nairaBold : designFont.naira }}>
            {s}
          </Text>
        ) : (
          s
        ),
      )
    })
  })
  return out
}

interface Props extends TextProps {
  variant?: TxtVariant
  color?: TxtColor
  bold?: boolean
  style?: StyleProp<TextStyle>
}

/** The one text component for redesigned screens: DM Sans, handoff sizes, naira glyph fallback. */
export function Txt({ variant = 'body', color = 'ink', bold, style, children, ...rest }: Props) {
  const { t } = useDesign()
  const spec = SPEC[variant]
  const isBold = bold ?? spec.bold
  const fg = color === 'white' ? '#ffffff' : t[color]
  return (
    <Text
      {...rest}
      style={[
        {
          fontFamily: isBold ? designFont.bold : designFont.regular,
          fontSize: spec.size,
          lineHeight: spec.line,
          letterSpacing: spec.spacing,
          color: fg,
        },
        style,
      ]}
    >
      {withNaira(children, isBold)}
    </Text>
  )
}

/** A formatted amount. Pass the string produced by the app's money formatter. */
export function Money({
  label,
  previous = false,
  size = 17,
  color,
}: {
  label: string
  previous?: boolean
  size?: number
  color?: TxtColor
}) {
  return (
    <Txt
      accessibilityLabel={label.replace(/₦/g, 'Naira ')}
      color={color ?? (previous ? 'muted' : 'ink')}
      bold={!previous}
      style={{
        fontSize: previous ? 13 : size,
        lineHeight: previous ? 18 : Math.round(size * 1.25),
        textDecorationLine: previous ? 'line-through' : 'none',
      }}
    >
      {label}
    </Txt>
  )
}
