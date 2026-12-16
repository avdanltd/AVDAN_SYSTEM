export interface LoginProblem {
  title: string
  text: string
  /** The account exists but cannot sign in yet: amber, not red. */
  inactive: boolean
}

/**
 * Turns a sign-in failure into on-screen wording. The API gives distinct, stable codes for
 * accounts that cannot sign in (ACCOUNT_PENDING, ACCOUNT_SUSPENDED); anything else is told apart
 * by its message. Same wording as the approved web sign-in.
 */
export function describeLoginError(error: { code?: string; message: string }): LoginProblem {
  if (error.code === 'ACCOUNT_SUSPENDED') {
    return { title: 'Store suspended', text: 'Your store is suspended. Contact AVDAN support for help.', inactive: true }
  }
  if (error.code === 'ACCOUNT_PENDING') {
    return { title: 'Application under review', text: 'Your application is under review. We will email you once it is decided.', inactive: true }
  }
  const m = error.message.toLowerCase()
  if (m.includes('not active')) {
    return { title: 'Account not active', text: 'This account is not active. Contact AVDAN for help.', inactive: true }
  }
  if (m.includes('invalid credentials') || m.includes('incorrect')) {
    return { title: 'Incorrect email or password', text: 'Check your email and password and try again.', inactive: false }
  }
  if (m.includes('network request failed') || m.includes('network error') || m.includes('failed to fetch')) {
    return { title: 'Can’t reach AVDAN', text: 'Check your connection and try again.', inactive: false }
  }
  return { title: 'Couldn’t sign in', text: error.message, inactive: false }
}
