import type { ReactNode } from 'react'
import { View } from 'react-native'
import { AuthArt, EmptyBlock, PhotoAuthFrame, Txt, openLegal, type IconName } from '@avdan/mobile'

const ART = require('../../../../assets/design/banners/fashion.webp')

/** Photo header: fashion banner, dark-to-clear overlay on the left, live heading (max 52% wide). */
function FashionArt({ title }: { title: string }) {
  return (
    <AuthArt
      source={ART}
      stops={[
        { offset: 0, color: '#210900', opacity: 0.93 },
        { offset: 0.34, color: '#331304', opacity: 0.7 },
        { offset: 0.65, color: '#331304', opacity: 0 },
      ]}
      backgroundColor="#301004"
      minHeight={130}
      paddingHorizontal={19}
      textWidth="52%"
    >
      <Txt variant="hero" color="white" accessibilityRole="header">{title}</Txt>
    </AuthArt>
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
 * The customer's account-access frame: the shared photo frame, with the heading on the photo and
 * inline while typing, and an optional pinned action.
 */
export function AuthFrame({ title, onBack, footer, plain, children }: FrameProps) {
  return (
    <PhotoAuthFrame
      onBack={onBack}
      sideWidth={48}
      barPaddingBottom={9}
      edge={18}
      footer={footer}
      header={(keyboard) =>
        plain ? null : keyboard ? (
          <Txt variant="hero" accessibilityRole="header">{title}</Txt>
        ) : (
          <FashionArt title={title} />
        )
      }
    >
      {children}
    </PhotoAuthFrame>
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

/** "By signing in you agree to our Terms and Privacy Policy" with live links. */
export function LegalText({ verb = 'signing in' }: { verb?: string }) {
  return (
    <Txt variant="small" color="muted" style={{ textAlign: 'center' }}>
      By {verb} you agree to our{' '}
      <Txt variant="small" color="blue" bold accessibilityRole="link" onPress={() => openLegal('terms')}>Terms</Txt>
      {' '}and{' '}
      <Txt variant="small" color="blue" bold accessibilityRole="link" onPress={() => openLegal('privacy')}>Privacy Policy</Txt>.
    </Txt>
  )
}
