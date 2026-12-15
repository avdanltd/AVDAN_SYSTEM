import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

export interface GradientStop {
  offset: number
  color: string
  opacity?: number
}

let counter = 0

/** Absolute-fill linear gradient (angle in degrees: 90 = left to right, 180 = top to bottom). */
export function Gradient({ stops, angle = 90 }: { stops: GradientStop[]; angle?: number }) {
  const id = `g${++counter}`
  const rad = ((angle - 90) * Math.PI) / 180
  const x2 = 0.5 + Math.cos(rad) / 2
  const y2 = 0.5 + Math.sin(rad) / 2
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1={1 - x2} y1={1 - y2} x2={x2} y2={y2}>
            {stops.map((s, i) => (
              <Stop key={i} offset={s.offset} stopColor={s.color} stopOpacity={s.opacity ?? 1} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  )
}
