import { apiClient } from '../../lib/api-client'
import { secureStorage } from '../../lib/secure-storage'

export interface LoginPayload {
  email: string
  password: string
}

export interface LoginResponse {
  message: string
  access_token?: string | null
  refresh_token?: string | null
}

export interface RegisterCustomerPayload {
  name: string
  email: string
  phone: string
  password: string
}

/** How a person confirms deleting their account: the password, or the code emailed to them. */
export type DeleteProof = { password: string } | { code: string }

/** What an emailed 6-digit code is for. The API decides what verifying it means. */
export type OtpPurpose = 'verify_email' | 'login' | 'reset_password'

export interface OtpVerifyResponse extends LoginResponse {
  /** Present only for `reset_password`: presented with the new password on the next screen. */
  grant?: string | null
}

export interface User {
  id: string
  name: string | null
  email: string | null
  phone: string | null
  role: string
  status: string
}

export const authService = {
  login: (payload: LoginPayload) => apiClient.post<LoginResponse>('/auth/login', payload),

  /** Creates a customer account; the API emails a 6-digit code that `verifyOtp` confirms. */
  registerCustomer: (payload: RegisterCustomerPayload) =>
    apiClient.post<{ user_id: string; message: string }>('/auth/register/customer', payload),

  /** Emails a code for `purpose`. The answer is the same whether or not the address has an account. */
  requestOtp: (email: string, purpose: OtpPurpose) =>
    apiClient.post<{ message: string }>('/auth/otp/request', { email, purpose }),

  verifyOtp: (payload: { email: string; purpose: OtpPurpose; code: string }) =>
    apiClient.post<OtpVerifyResponse>('/auth/otp/verify', payload),

  /** Second step of a reset: the grant from verifying the code, plus the new password. */
  resetPassword: (payload: { email: string; grant: string; password: string }) =>
    apiClient.post<{ message: string }>('/auth/password/reset', payload),

  // Mobile has no cookie, so the refresh token goes in the body; without it the server cannot
  // revoke the session.
  logout: async () => {
    const { refreshToken } = await secureStorage.getTokens()
    return apiClient.post<{ message: string }>(
      '/auth/logout',
      refreshToken ? { refresh_token: refreshToken } : {},
    )
  },

  getMe: () => apiClient.get<User>('/auth/me'),

  /** Registers this device's Expo push token for the signed-in user. */
  savePushToken: (token: string) =>
    apiClient.patch<{ message: string }>('/auth/me/push-token', { token }),

  /** Detaches this device from the user on sign-out so their pushes stop arriving here. */
  clearPushToken: () => apiClient.delete<{ message: string }>('/auth/me/push-token'),

  forgotPassword: (email: string) =>
    apiClient.post<{ message: string }>('/auth/forgot-password', { email }),

  /** Confirm with the current password, or with the code from `requestDeleteCode`. */
  deleteAccount: (proof: DeleteProof) =>
    apiClient.post<{ message: string }>('/auth/me/delete-account', proof),

  /** Email the signed-in person a 6-digit code that confirms deleting their account. */
  requestDeleteCode: () => apiClient.post<{ message: string }>('/auth/me/delete-account/code', {}),

  changePassword: (payload: { current_password: string; new_password: string }) =>
    apiClient.post<{ message: string }>('/auth/change-password', payload),

  updateMe: (payload: Partial<Pick<User, 'name' | 'phone'>>) =>
    apiClient.patch<User>('/auth/me', payload),
}
