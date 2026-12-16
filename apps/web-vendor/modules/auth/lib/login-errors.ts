/**
 * Turns a sign-in failure into the wording used on screen. The API gives distinct, stable error
 * codes for accounts that cannot sign in (ACCOUNT_PENDING, ACCOUNT_SUSPENDED); everything else is
 * told apart by its message.
 */
export function describeLoginError(error: { code?: string; message: string }): { text: string; inactive: boolean } {
  if (error.code === 'ACCOUNT_SUSPENDED') {
    return { text: 'Your store is suspended. Contact AVDAN support for help.', inactive: true }
  }
  if (error.code === 'ACCOUNT_PENDING') {
    return { text: 'Your application is under review. We will email you once it is decided.', inactive: true }
  }
  const m = error.message.toLowerCase()
  if (m.includes('not active')) {
    return { text: 'This account is not active. Contact AVDAN for help.', inactive: true }
  }
  if (m.includes('invalid credentials')) {
    return { text: 'The email or password is incorrect.', inactive: false }
  }
  return { text: error.message, inactive: false }
}
