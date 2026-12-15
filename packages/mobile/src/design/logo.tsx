import { Image, StyleSheet, View } from 'react-native'

import { useDesign } from './context'

export type LogoPlacement = 'header' | 'keyboard' | 'splash'

// The supplied artwork, byte-for-byte (612 x 408 canvas with transparent margin). Never retyped,
// recoloured or redrawn: AVDAN sits under the emblem inside the image itself.
const SOURCE = require('../../assets/avdan-design/avdan-logo.webp')

const SCALE: Record<LogoPlacement, number> = { header: 0.2, keyboard: 0.17, splash: 0.5 }

/** Frame sizes: header 60x64, compact auth 51x54.4, launch 150x160. */
export function logoFrame(placement: LogoPlacement) {
  const s = SCALE[placement]
  return { width: 300 * s, height: 320 * s }
}

interface Props {
  placement?: LogoPlacement
  /** Set when the parent control already announces the destination (e.g. "AVDAN home"). */
  decorative?: boolean
}

/**
 * The original stacked AVDAN logo as one image. Only the outer transparent margin is clipped
 * (visible frame is the 300x320 area at (156,16)). Dark mode gets a white backing so the navy
 * lettering stays legible.
 */
export function AvdanStackedLogo({ placement = 'header', decorative = false }: Props) {
  const { isDark } = useDesign()
  const s = SCALE[placement]
  return (
    <View
      accessible={!decorative}
      accessibilityRole="image"
      accessibilityLabel={decorative ? undefined : 'AVDAN'}
      importantForAccessibility={decorative ? 'no-hide-descendants' : 'yes'}
      style={[
        styles.frame,
        {
          width: 300 * s,
          height: 320 * s,
          backgroundColor: isDark ? '#ffffff' : 'transparent',
          borderRadius: placement === 'splash' ? 33 : 14,
        },
      ]}
    >
      <Image
        accessible={false}
        source={SOURCE}
        resizeMode="contain"
        style={{ position: 'absolute', left: -156 * s, top: -16 * s, width: 612 * s, height: 408 * s }}
      />
    </View>
  )
}

const styles = StyleSheet.create({ frame: { flexShrink: 0, overflow: 'hidden' } })
