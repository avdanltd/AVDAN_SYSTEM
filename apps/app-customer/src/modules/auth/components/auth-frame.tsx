import type { ReactNode } from 'react'
import { Image, KeyboardAvoidingView, Linking, Platform, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ActionBar, AvdanStackedLogo, EmptyBlock, Gradient, SquareBtn, Txt, useDesign, type IconName } from '@avdan/mobile'

import { useKeyboardOpen } from '../hooks/use-keyboard-open'

const EDGE = 18
const ART = require('../../../../assets/design/banners/fashion.webp')

/** Photo header: fashion banner, dark-to-clear overlay on the left, live heading (max 52% wide). */
function AuthArt({ title }: { title: string }) {
  return (
    <View style={styles.art}>
      <Image source={ART} accessible={false} resizeMode="cover" style={styles.artImage} />
      <Gradient
        angle={90}
        stops={[
          { offset: 0, color: '#210900', opacity: 0.93 },
          { offset: 0.34, color: '#331304', opacity: 0.7 },
          { offset: 0.65, color: '#331304', opacity: 0 },
        ]}
      />
      <View style={{ maxWidth: '52%' }}>
        <View style={styles.gold} />
        <Txt variant="hero" color="white" accessibilityRole="header">{title}</Txt>
      </View>
    </View>
  )
}

interface FrameProps {
  title: string
  onBack?: () => void
  /** Pinned primary action (sign-up, verify, reset). Sits above the keyboard. */
  footer?: ReactNode
  /** Skip the photo header (result screens use an icon block instead). */
  plain?: boolean
  children: ReactNode
}

/**
 * Shared frame for every account-access step: back button, the one original stacked logo (compact
 * while the keyboard is open), the photo header that yields to an inline heading while typing,
 * and the form in the same scroll container so autofill and typed values survive a resize.
 */
export function AuthFrame({ title, onBack, footer, plain, children }: FrameProps) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const keyboard = useKeyboardOpen()
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.bar, { paddingTop: insets.top + 4 }]}>
        <View style={styles.side}>{onBack ? <SquareBtn icon="left" label="Back" size={25} onPress={onBack} /> : null}</View>
        <AvdanStackedLogo placement={keyboard ? 'keyboard' : 'header'} />
        <View style={styles.side} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingHorizontal: EDGE, paddingTop: 6, paddingBottom: 24, gap: 14, flexGrow: 1 }}
      >
        {plain ? null : keyboard ? (
          <Txt variant="hero" accessibilityRole="header">{title}</Txt>
        ) : (
          <AuthArt title={title} />
        )}
        {children}
      </ScrollView>
      {footer ? <ActionBar inset={!keyboard}>{footer}</ActionBar> : null}
    </KeyboardAvoidingView>
  )
}

/** Result step (check your email, locked, account verified): icon block, copy, one action. */
export function AuthResult({
  icon, title, text, action, onAction, tone, children,
}: {
  icon: IconName
  title: string
  text: string
  action?: string
  onAction?: () => void
  tone?: 'danger'
  children?: ReactNode
}) {
  return (
    <View style={{ flex: 1, justifyContent: 'center', gap: 6 }}>
      <EmptyBlock icon={icon} title={title} text={text} action={action} onAction={onAction} tone={tone} />
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 10, paddingBottom: 9 },
  side: { width: 48 },
  art: { minHeight: 130, borderRadius: 20, overflow: 'hidden', backgroundColor: '#301004', paddingVertical: 16, paddingHorizontal: 19, justifyContent: 'center' },
  artImage: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
  gold: { width: 26, height: 3, borderRadius: 9, backgroundColor: '#ffb52e', marginBottom: 10 },
})

const SITE = 'https://avdanstore.com'

/** "By signing in you agree to our Terms and Privacy Policy" with live links. */
export function LegalText({ verb = 'signing in' }: { verb?: string }) {
  const open = (path: string) => () => void Linking.openURL(`${SITE}${path}`)
  return (
    <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>
      By {verb} you agree to our{' '}
      <Txt variant="small" color="blue" bold accessibilityRole="link" onPress={open('/terms')}>Terms</Txt>
      {' '}and{' '}
      <Txt variant="small" color="blue" bold accessibilityRole="link" onPress={open('/privacy')}>Privacy Policy</Txt>.
    </Txt>
  )
}
