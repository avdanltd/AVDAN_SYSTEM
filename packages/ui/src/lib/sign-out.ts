// A deliberate sign-out is not an expired session. Each web app's api-client checks this flag so the
// 401s from requests still in flight neither refresh the session (which would set new cookies after
// the sign-out cleared them) nor redirect to the sign-in screen with the expiry notice.
// Sign-out ends with a full page load, which resets the flag.
let signingOut = false

export function markSigningOut(): void {
  signingOut = true
}

export function isSigningOut(): boolean {
  return signingOut
}
