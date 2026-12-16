import { ApiClientError } from '../../lib/api-client'

/** Small pieces every sign-in screen needs: the email check, the code clock and error wording. */

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export const isEmail = (value: string): boolean => EMAIL.test(value.trim())

export const CODE_LENGTH = 6
export const RESEND_SECONDS = 60

export const resendClock = (seconds: number): string => `00:${String(seconds).padStart(2, '0')}`

export interface LoginProblem {
  title: string
  text: string
  /** The account exists but cannot sign in: amber, not red. */
  inactive: boolean
}

interface Wording {
  title: string
  text: string
}

export interface LoginErrorWording {
  /** Omit where a 429 is handled by its own screen. */
  rateLimited?: Wording
  suspended: Wording
  pending: Wording
  notActive: Wording & { matches: string[] }
  badCredentials: Wording & { matches: string[] }
  /** Heading over the API's own message when nothing else matches. */
  fallbackTitle: string
}

/** The API's stable code and status, where the failure came from the API. */
export const loginErrorInfo = (e: Error): { code?: string; status?: number; message: string } =>
  e instanceof ApiClientError ? { code: e.code, status: e.status, message: e.message } : { message: e.message }

/**
 * Turns a sign-in failure into on-screen wording. The API gives distinct, stable codes for
 * accounts that cannot sign in (ACCOUNT_PENDING, ACCOUNT_SUSPENDED); anything else is told apart
 * by its message. Each app supplies its own words.
 */
export function createLoginErrorDescriber(wording: LoginErrorWording) {
  const problem = ({ title, text }: Wording, inactive: boolean): LoginProblem => ({ title, text, inactive })
  return (error: { code?: string; status?: number; message: string }): LoginProblem => {
    if (wording.rateLimited && error.status === 429) return problem(wording.rateLimited, false)
    if (error.code === 'ACCOUNT_SUSPENDED') return problem(wording.suspended, true)
    if (error.code === 'ACCOUNT_PENDING') return problem(wording.pending, true)
    const m = error.message.toLowerCase()
    if (wording.notActive.matches.some((s) => m.includes(s))) return problem(wording.notActive, true)
    if (wording.badCredentials.matches.some((s) => m.includes(s))) return problem(wording.badCredentials, false)
    if (m.includes('network request failed') || m.includes('network error') || m.includes('failed to fetch')) {
      return { title: 'Can’t reach AVDAN', text: 'Check your connection and try again.', inactive: false }
    }
    return { title: wording.fallbackTitle, text: error.message, inactive: false }
  }
}
