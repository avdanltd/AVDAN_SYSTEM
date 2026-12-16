import { useEffect, useState, type ReactNode } from 'react'
import { Image, Keyboard, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AvdanStackedLogo, Gradient, Icon, LinkBtn, SquareBtn, Txt, openLegal, useDesign, useTheme } from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

const EDGE = 20
const ART = require('../../../../assets/design/banners/sell.webp')

/** True while the on-screen keyboard is up: the photo yields to a plain heading. */
function useKeyboardOpen(): boolean {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const show = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true))
    const hide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])
  return open
}

/** The seller photograph with its dark-to-clear overlay, a short amber rule and the promise. */
function AuthArt() {
  return (
    <View style={styles.art}>
      <Image source={ART} accessible={false} resizeMode="cover" style={styles.artImage} />
      <Gradient
        angle={90}
        stops={[
          { offset: 0, color: '#06205c', opacity: 0.96 },
          { offset: 0.45, color: '#0a2f86', opacity: 0.78 },
          { offset: 0.78, color: '#0a2f86', opacity: 0 },
        ]}
      />
      <View style={{ maxWidth: '62%' }}>
        <View style={styles.gold} />
        <Txt variant="title" color="white" style={{ fontSize: 22, lineHeight: 25 }}>
          Run your store.{'\n'}Grow your business.
        </Txt>
      </View>
    </View>
  )
}

/** "Need help? Contact vendor support" with Privacy and Terms underneath. */
export function AuthFooter({ legal = true }: { legal?: boolean }) {
  return (
    <View style={{ alignItems: 'center', gap: 2, marginTop: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', justifyContent: 'center' }}>
        <Txt variant="small" color="muted">Need help? </Txt>
        <LinkBtn label="Contact vendor support" onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAILS.business}`)} />
      </View>
      {legal ? (
        <View style={{ flexDirection: 'row', gap: 22 }}>
          <LinkBtn label="Privacy" onPress={() => openLegal('privacy')} />
          <LinkBtn label="Terms" onPress={() => openLegal('terms')} />
        </View>
      ) : null}
    </View>
  )
}

interface FrameProps {
  title: string
  onBack?: () => void
  /** Hide the photo (result screens). */
  plain?: boolean
  children: ReactNode
}

/**
 * Shared frame for every sign-in step: the one original stacked logo, "Vendor" and the theme
 * toggle, the seller photograph, then the form. Everything sits in one scroll container so the
 * keyboard and autofill never hide a field; the photo steps aside while typing.
 */
export function AuthFrame({ title, onBack, plain, children }: FrameProps) {
  const { t, isDark } = useDesign()
  const { setPreference } = useTheme()
  const insets = useSafeAreaInsets()
  const keyboard = useKeyboardOpen()
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <View style={styles.side}>{onBack ? <SquareBtn icon="left" label="Back" size={25} onPress={onBack} /> : null}</View>
        <AvdanStackedLogo placement={keyboard ? 'keyboard' : 'header'} />
        <View style={[styles.side, styles.right]}>
          <Txt bold color="muted" style={{ fontSize: 13 }}>Vendor</Txt>
          <Pressable
            onPress={() => setPreference(isDark ? 'light' : 'dark')}
            accessibilityRole="button"
            accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            style={styles.theme}
          >
            <Icon name={isDark ? 'sun' : 'moon'} size={21} color={t.ink} />
          </Pressable>
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 6, paddingBottom: insets.bottom + 24, gap: 14, flexGrow: 1 }}
      >
        {plain || keyboard ? null : <AuthArt />}
        {title ? <Txt variant="hero" accessibilityRole="header" style={{ fontSize: 27 }}>{title}</Txt> : null}
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingBottom: 6 },
  side: { width: 110, flexDirection: 'row', alignItems: 'center' },
  right: { justifyContent: 'flex-end', gap: 2 },
  theme: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  art: { minHeight: 126, borderRadius: 20, overflow: 'hidden', backgroundColor: '#0a2f86', paddingVertical: 16, paddingHorizontal: 16, justifyContent: 'center' },
  artImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  gold: { width: 26, height: 3, borderRadius: 9, backgroundColor: '#ffb52e', marginBottom: 10 },
})
