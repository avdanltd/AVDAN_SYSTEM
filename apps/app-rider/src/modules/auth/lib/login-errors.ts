export interface LoginProblem {
  title: string
  text: string
  /** The account exists but cannot sign in: amber, not red. */
  inactive: boolean
}

/** Turns a sign-in failure into rider wording, using the API's stable codes where it has them. */
export function describeLoginError(error: { code?: string; status?: number; message: string }): LoginProblem {
  if (error.status === 429) {
    return { title: 'Please wait', text: 'Too many requests. Please wait before trying again.', inactive: false }
  }
  if (error.code === 'ACCOUNT_SUSPENDED') {
    return { title: 'Account suspended', text: 'Your rider account is suspended. Contact AVDAN support.', inactive: true }
  }
  if (error.code === 'ACCOUNT_PENDING') {
    return { title: 'Account not active yet', text: 'Your rider account is still under review.', inactive: true }
  }
  const m = error.message.toLowerCase()
  if (m.includes('not active') || m.includes('deactivated')) {
    return { title: 'Account not active', text: 'This account is not active. Contact AVDAN support.', inactive: true }
  }
  if (m.includes('invalid credentials')) {
    return { title: 'Could not sign in', text: 'Check your email and password.', inactive: false }
  }
  if (m.includes('network request failed') || m.includes('network error') || m.includes('failed to fetch')) {
    return { title: 'Can’t reach AVDAN', text: 'Check your connection and try again.', inactive: false }
  }
  return { title: 'Please check', text: error.message, inactive: false }
}
