import { apiClient } from '../../lib/api-client'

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

  verifyOtp: (payload: { user_id: string; otp: string }) =>
    apiClient.post<{ message: string }>('/auth/verify-otp', payload),

  resendOtp: (userId: string) =>
    apiClient.post<{ message: string }>('/auth/resend-otp', { user_id: userId, otp: '' }),

  logout: () => apiClient.post<{ message: string }>('/auth/logout', {}),

  getMe: () => apiClient.get<User>('/auth/me'),

  /** Registers this device's Expo push token for the signed-in user. */
  savePushToken: (token: string) =>
    apiClient.patch<{ message: string }>('/auth/me/push-token', { token }),

  /** Detaches this device from the user on sign-out so their pushes stop arriving here. */
  clearPushToken: () => apiClient.delete<{ message: string }>('/auth/me/push-token'),

  forgotPassword: (email: string) =>
    apiClient.post<{ message: string }>('/auth/forgot-password', { email }),

  deleteAccount: (password: string) =>
    apiClient.post<{ message: string }>('/auth/me/delete-account', { password }),

  changePassword: (payload: { current_password: string; new_password: string }) =>
    apiClient.post<{ message: string }>('/auth/change-password', payload),

  updateMe: (payload: Partial<Pick<User, 'name' | 'phone'>>) =>
    apiClient.patch<User>('/auth/me', payload),
}
