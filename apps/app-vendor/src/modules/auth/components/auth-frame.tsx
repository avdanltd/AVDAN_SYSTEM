import type { ReactNode } from 'react'
import { Linking, Pressable, StyleSheet, View } from 'react-native'
import { AuthArt, Icon, LinkBtn, PhotoAuthFrame, Txt, openLegal, useDesign, useTheme } from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

const ART = require('../../../../assets/design/banners/sell.webp')

/** The seller photograph with its dark-to-clear overlay, a short amber rule and the promise. */
function SellerArt() {
  return (
    <AuthArt
      source={ART}
      stops={[
        { offset: 0, color: '#06205c', opacity: 0.96 },
        { offset: 0.45, color: '#0a2f86', opacity: 0.78 },
        { offset: 0.78, color: '#0a2f86', opacity: 0 },
      ]}
      backgroundColor="#0a2f86"
      minHeight={126}
      paddingHorizontal={16}
      textWidth="62%"
    >
      <Txt variant="title" color="white" style={{ fontSize: 22, lineHeight: 25 }}>
        Run your store.{'\n'}Grow your business.
      </Txt>
    </AuthArt>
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
 * The vendor's sign-in frame: the shared photo frame with "Vendor" and the theme toggle, the
 * seller photograph (which steps aside while typing), then the form.
 */
export function AuthFrame({ title, onBack, plain, children }: FrameProps) {
  const { t, isDark } = useDesign()
  const { setPreference } = useTheme()
  return (
    <PhotoAuthFrame
      onBack={onBack}
      sideWidth={110}
      barPaddingBottom={6}
      edge={20}
      padForInset
      barRight={
        <>
          <Txt bold color="muted" style={{ fontSize: 13 }}>Vendor</Txt>
          <Pressable
            onPress={() => setPreference(isDark ? 'light' : 'dark')}
            accessibilityRole="button"
            accessibilityLabel={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            style={styles.theme}
          >
            <Icon name={isDark ? 'sun' : 'moon'} size={21} color={t.ink} />
          </Pressable>
        </>
      }
      header={(keyboard) => (
        <>
          {plain || keyboard ? null : <SellerArt />}
          {title ? <Txt variant="hero" accessibilityRole="header" style={{ fontSize: 27 }}>{title}</Txt> : null}
        </>
      )}
    >
      {children}
    </PhotoAuthFrame>
  )
}

const styles = StyleSheet.create({
  theme: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
})
