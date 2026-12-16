import { createLoginErrorDescriber } from '@avdan/mobile'

/** Rider wording for a failed sign-in. */
export const describeLoginError = createLoginErrorDescriber({
  rateLimited: { title: 'Please wait', text: 'Too many requests. Please wait before trying again.' },
  suspended: { title: 'Account suspended', text: 'Your rider account is suspended. Contact AVDAN support.' },
  pending: { title: 'Account not active yet', text: 'Your rider account is still under review.' },
  notActive: { matches: ['not active', 'deactivated'], title: 'Account not active', text: 'This account is not active. Contact AVDAN support.' },
  badCredentials: { matches: ['invalid credentials'], title: 'Could not sign in', text: 'Check your email and password.' },
  fallbackTitle: 'Please check',
})
