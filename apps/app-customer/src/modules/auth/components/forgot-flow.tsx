import { Btn, CodeResetFlow, Field, Notice, PasswordField, Txt } from '@avdan/mobile'

import { AuthFrame, AuthResult } from './auth-frame'

/** The customer's forgot-password screens on the shared emailed-code reset flow. */
export function ForgotFlow({ onBack, onSignIn }: { onBack: () => void; onSignIn: () => void }) {
  return (
    <CodeResetFlow
      Frame={AuthFrame}
      onBack={onBack}
      emailField={{ label: 'Email', icon: 'mail' }}
      codeTitle="Check your email"
      done={
        <AuthResult
          icon="check"
          title="Password changed"
          text="Use your new password the next time you sign in."
          action="Sign in"
          onAction={onSignIn}
        />
      }
      renderPassword={({ password, setPassword, confirm, setConfirm, show, toggleShow, error, busy, submit }) => (
        <AuthFrame
          title="Choose a new password"
          onBack={onBack}
          footer={<Btn label="Reset password" busy={busy} busyLabel="Updating…" onPress={submit} />}
        >
          <Txt color="muted">Your code is confirmed. Enter your new password twice.</Txt>
          {error ? <Notice tone="danger" icon="info">{error}</Notice> : null}
          <PasswordField
            label="New password"
            icon="lock"
            value={password}
            onChangeText={setPassword}
            placeholder="Create password"
            show={show}
            onToggle={toggleShow}
            eyeColor="muted"
            autoCapitalize="none"
            autoComplete="new-password"
          />
          <Txt variant="caption" color="muted" style={{ marginTop: -6 }}>Use 8 or more characters.</Txt>
          <Field label="Confirm password" icon="lock" value={confirm} onChangeText={setConfirm} placeholder="Repeat password" secureTextEntry={!show} autoCapitalize="none" autoComplete="new-password" returnKeyType="go" onSubmitEditing={submit} />
        </AuthFrame>
      )}
    />
  )
}
