import { loginErrorInfo, type CodeStepStyle } from '@avdan/mobile'

import { describeLoginError } from './login-errors'

/** The vendor's code step: paste hint, button above the links, suspended/pending in amber. */
export const VENDOR_CODE_STEP: CodeStepStyle = {
  hint: 'You can paste the full code.',
  inputLabel: 'Six-digit verification code',
  submitFirst: true,
  boldCountdown: true,
  describeError: (e) => {
    const p = describeLoginError(loginErrorInfo(e))
    return { text: p.inactive ? p.text : e.message || 'That code is incorrect. Try again.', inactive: p.inactive }
  },
}
