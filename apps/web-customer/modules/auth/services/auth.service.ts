import { apiClient } from '@/lib/api-client'

export interface LoginPayload {
  email: string
  password: string
}

export interface RegisterCustomerPayload {
  email: string
  phone: string
  password: string
  name: string
}

export interface VerifyOtpPayload {
  user_id: string
  otp: string
}

export interface User {
  id: string
  name: string | null
  email: string | null
  phone: string | null
  role: string
  status: string
}

export type OtpPurpose = 'verify_email' | 'login' | 'reset_password'

export const authService = {
  /** Emails a 6-digit code for `purpose`. Same answer whether or not the address has an account. */
  requestCode: (email: string, purpose: OtpPurpose) =>
    apiClient.post<{ message: string }>('/auth/otp/request', { email, purpose }),

  /** Checks a code. For `login` the API also signs the person in; for `reset_password` it
   *  returns a grant to present with the new password. */
  verifyCode: (payload: { email: string; purpose: OtpPurpose; code: string }) =>
    apiClient.post<{ message: string; grant?: string | null }>('/auth/otp/verify', payload),

  resetPasswordWithGrant: (payload: { email: string; grant: string; password: string }) =>
    apiClient.post<{ message: string }>('/auth/password/reset', payload),

  forgotPassword: (email: string) =>
    apiClient.post<{ message: string }>('/auth/forgot-password', { email }),

  getPasswordReset: (token: string) =>
    apiClient.get<{ name: string | null; email: string | null; role: string }>(
      `/auth/reset/${encodeURIComponent(token)}`,
    ),

  resetPassword: (payload: { token: string; password: string }) =>
    apiClient.post<{ message: string }>('/auth/reset-password', payload),

  changePassword: (payload: { current_password: string; new_password: string }) =>
    apiClient.post<{ message: string }>('/auth/change-password', payload),

  login: (payload: LoginPayload) =>
    apiClient.post<{ message: string }>('/auth/login', payload),

  registerCustomer: (payload: RegisterCustomerPayload) =>
    apiClient.post<{ user_id: string; message: string }>('/auth/register/customer', payload),

  verifyOtp: (payload: VerifyOtpPayload) =>
    apiClient.post<{ message: string }>('/auth/verify-otp', payload),

  resendOtp: (userId: string) =>
    apiClient.post<{ message: string }>('/auth/resend-otp', { user_id: userId, otp: '' }),

  /** Confirm with the current password, or with the code emailed by `requestDeleteCode`. */
  deleteAccount: (proof: { password: string } | { code: string }) =>
    apiClient.post<{ message: string }>('/auth/me/delete-account', proof),

  requestDeleteCode: () => apiClient.post<{ message: string }>('/auth/me/delete-account/code', {}),

  logout: () => apiClient.post<{ message: string }>('/auth/logout', {}),

  getMe: () => apiClient.get<User>('/auth/me'),
}
