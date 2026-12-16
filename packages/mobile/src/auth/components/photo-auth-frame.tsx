import type { ReactNode } from 'react'
import { Image, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ImageSourcePropType } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useDesign } from '../../design/context'
import { Gradient, type GradientStop } from '../../design/gradient'
import { AvdanStackedLogo } from '../../design/logo'
import { ActionBar, SquareBtn } from '../../design/primitives'
import { useKeyboardOpen } from '../hooks/use-keyboard-open'

interface FrameProps {
  onBack?: () => void
  /** Right side of the top bar. */
  barRight?: ReactNode
  /** Width of each side of the top bar, so the logo stays centred. */
  sideWidth: number
  barPaddingBottom: number
  edge: number
  /** Add the bottom safe-area inset under the last item. */
  padForInset?: boolean
  /** Pinned primary action. Sits above the keyboard. */
  footer?: ReactNode
  /** Photo and heading; redrawn when the keyboard opens or closes. */
  header: (keyboardOpen: boolean) => ReactNode
  children: ReactNode
}

/**
 * The sign-in frame with a centred stacked logo (compact while the keyboard is open), a back
 * button, and everything below in one scroll container so the keyboard and autofill never hide
 * a field.
 */
export function PhotoAuthFrame({ onBack, barRight, sideWidth, barPaddingBottom, edge, padForInset, footer, header, children }: FrameProps) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const keyboard = useKeyboardOpen()
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.bar, { paddingTop: insets.top + 4, paddingBottom: barPaddingBottom }]}>
        <View style={[styles.side, { width: sideWidth }]}>{onBack ? <SquareBtn icon="left" label="Back" size={25} onPress={onBack} /> : null}</View>
        <AvdanStackedLogo placement={keyboard ? 'keyboard' : 'header'} />
        <View style={[styles.side, styles.right, { width: sideWidth }]}>{barRight}</View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: edge, paddingTop: 6, paddingBottom: (padForInset ? insets.bottom : 0) + 24, gap: 14, flexGrow: 1 }}
      >
        {header(keyboard)}
        {children}
      </ScrollView>
      {footer ? <ActionBar inset={!keyboard}>{footer}</ActionBar> : null}
    </KeyboardAvoidingView>
  )
}

interface ArtProps {
  source: ImageSourcePropType
  /** Left-to-right overlay over the photo. */
  stops: GradientStop[]
  backgroundColor: string
  minHeight: number
  paddingHorizontal: number
  /** How far across the photo the text may run. */
  textWidth: `${number}%`
  children: ReactNode
}

/** A banner photograph with its dark-to-clear overlay and a short amber rule above the text. */
export function AuthArt({ source, stops, backgroundColor, minHeight, paddingHorizontal, textWidth, children }: ArtProps) {
  return (
    <View style={[styles.art, { backgroundColor, minHeight, paddingHorizontal }]}>
      <Image source={source} accessible={false} resizeMode="cover" style={styles.artImage} />
      <Gradient angle={90} stops={stops} />
      <View style={{ maxWidth: textWidth }}>
        <View style={styles.gold} />
        {children}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10 },
  side: { flexDirection: 'row', alignItems: 'center' },
  right: { justifyContent: 'flex-end', gap: 2 },
  art: { borderRadius: 20, overflow: 'hidden', paddingVertical: 16, justifyContent: 'center' },
  artImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  gold: { width: 26, height: 3, borderRadius: 9, backgroundColor: '#ffb52e', marginBottom: 10 },
})
