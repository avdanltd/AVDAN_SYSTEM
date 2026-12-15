/**
 * Turns the sign-in API's message into the wording used on screen. The API only tells us the
 * credentials were wrong, the account is not active (pending review or suspended: it does not say
 * which), or the account is rate limited, so that is all we claim.
 */
export function describeLoginError(message: string): { text: string; inactive: boolean } {
  const m = message.toLowerCase()
  if (m.includes('not active')) {
    return {
      text: 'This account is not active. If you applied recently it may still be under review; otherwise your store may be suspended. Contact AVDAN for help.',
      inactive: true,
    }
  }
  if (m.includes('invalid credentials')) {
    return { text: 'The email or password is incorrect.', inactive: false }
  }
  return { text: message, inactive: false }
}
