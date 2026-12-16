import { createLoginErrorDescriber } from '@avdan/mobile'

/** Vendor wording for a failed sign-in. Same wording as the approved web sign-in. */
export const describeLoginError = createLoginErrorDescriber({
  suspended: { title: 'Store suspended', text: 'Your store is suspended. Contact AVDAN support for help.' },
  pending: { title: 'Application under review', text: 'Your application is under review. We will email you once it is decided.' },
  notActive: { matches: ['not active'], title: 'Account not active', text: 'This account is not active. Contact AVDAN for help.' },
  badCredentials: { matches: ['invalid credentials', 'incorrect'], title: 'Incorrect email or password', text: 'Check your email and password and try again.' },
  fallbackTitle: 'Couldn’t sign in',
})
