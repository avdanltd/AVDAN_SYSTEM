import { Btn, CodeResetFlow, EmptyBlock, Notice, PasswordField, Txt } from '@avdan/mobile'

import { VENDOR_CODE_STEP } from '../lib/code-step'
import { AuthFooter, AuthFrame } from './auth-frame'

/**
 * The vendor's forgot-password screens on the shared emailed-code reset flow. If the reset window
 * ran out, the vendor is sent back to the first step with a plain message.
 */
export function ForgotFlow({ onBack, onSignIn }: { onBack: () => void; onSignIn: () => void }) {
  return (
    <CodeResetFlow
      Frame={AuthFrame}
      onBack={onBack}
      emailField={{ label: 'Email address', textContentType: 'emailAddress' }}
      codeTitle="Enter verification code"
      codeStep={VENDOR_CODE_STEP}
      footer={<AuthFooter />}
      restartOnExpired
      done={<EmptyBlock icon="check" title="Password changed" text="Use your new password the next time you sign in." action="Sign in" onAction={onSignIn} />}
      renderPassword={({ password, setPassword, confirm, setConfirm, show, toggleShow, error, busy, submit }) => (
        <AuthFrame title="Create new password" onBack={onBack}>
          <Txt color="muted">Your code is confirmed. Enter your new password twice.</Txt>
          {error ? <Notice tone="danger" icon="info">{error}</Notice> : null}
          <PasswordField label="New password" value={password} onChangeText={setPassword} show={show} onToggle={toggleShow} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" />
          <Txt variant="caption" color="muted" style={{ marginTop: -6 }}>Use 8 or more characters.</Txt>
          <PasswordField label="Confirm new password" value={confirm} onChangeText={setConfirm} show={show} onToggle={toggleShow} autoCapitalize="none" autoComplete="new-password" textContentType="newPassword" returnKeyType="go" onSubmitEditing={submit} />
          <Btn label="Set new password" busy={busy} busyLabel="Updating…" onPress={submit} />
          <AuthFooter />
        </AuthFrame>
      )}
    />
  )
}
