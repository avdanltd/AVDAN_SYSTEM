/**
 * @avdan/mobile — the shared React Native layer for every AVDAN mobile app.
 *
 * `packages/ui` cannot serve this purpose: it is Tailwind + Shadcn and none of it runs in React
 * Native. This package is the RN equivalent — design tokens, themed primitives, the brand mark,
 * the HTTP client, and the auth module.
 *
 * What deliberately stays in each app:
 *  - status label maps  (`constants/status.ts`) — the same state reads differently per role
 *  - the sign-in screen layouts — different copy and hero (their logic and parts are shared below)
 *  - anything domain-specific (rider dispatch, vendor catalog, ...)
 */

/* ── Theme ────────────────────────────────────────────────────────────────── */
export {
  brandColors,
  createStatusLabel,
  darkColors,
  fonts,
  lightColors,
  palettes,
  radius,
  shadowCard,
  shadowModal,
  spacing,
  statusColors,
  type ColorScheme,
  type Palette,
} from './theme/tokens'
export { ThemeProvider, useTheme, type ThemePreference } from './theme/context'

/* ── Components ───────────────────────────────────────────────────────────── */
export {
  Badge,
  BrandLoader,
  Button,
  Card,
  EmptyState,
  InfoRow,
  SectionTitle,
  Skeleton,
  Spinner,
} from './components/ui'
export { AvdanLogo, AvdanMark } from './components/brand-logo'
export { AuthSplitShell } from './components/auth-split-shell'
export { ForgotPasswordScreen } from './components/forgot-password'
export { OtpCodeStep } from './components/otp-code-step'
export { CodeInput } from './components/code-input'
export { DeleteProofField } from './components/delete-proof'
export { CodeLoginForm } from './components/code-login-form'
export { ChangePasswordScreen } from './components/change-password'
export { ConfirmDialog } from './components/confirm-dialog'
export { AddressFields } from './components/address-fields'
export { Blink } from './components/blink'
export { LocationPrompt } from './components/location-prompt'
export { OrderStatsCharts, type OrderStatsData } from './components/order-stats-charts'
export { ContactSupport } from './components/contact-support'
export { SupportChatScreen, type PickedPhoto } from './components/support-chat'
export { pickSupportPhoto } from './lib/pick-photo'
export { AccountLegal } from './components/account-legal'
export { LegalFooter } from './components/legal-footer'
export { LegalModalHost, openLegal, useLegalModal } from './components/legal-modal'
export { AttentionBanner, useAlertChime } from './components/attention-alert'
export { ProblemBanner } from './components/problem-banner'
export { SizeStockEditor, SizeChoice, completeStock, draftFrom, totalStock } from './components/size-picker'
export type { SizeStockDraft, SizeType } from './components/size-picker'
export { OptionsEditor, emptyOptions, hasOptions, optionsDraftFrom, optionsPayload, optionsTotal } from './components/options-editor'
export type { OptionRow, OptionsDraft, OptionsFields, OptionsKind, OptionsPayload } from './components/options-editor'
export { OptionChoice, hasPriceRange, unitsLeft, missingChoice, optionLabel } from './components/option-choice'
export type { OptionStock } from './components/option-choice'
export { NotificationsScreen, useNotificationInbox, useUnreadNotifications, type InboxNotification } from './components/notifications-screen'
export { MAPS_AVAILABLE } from './lib/maps'
export {
  fetchRoadRoute,
  fetchRoadRouteDetails,
  haversineKm,
  REFETCH_DISTANCE_KM,
  type RoadRoute,
  type RoutePoint,
} from './lib/road-route'
export { StarRating } from './components/star-rating'
export { WalletPanel, type WalletPanelProps } from './components/wallet-panel'

/* ── Lib ──────────────────────────────────────────────────────────────────── */
export { ApiClientError, apiClient, configureApiClient, getApiUrl, getWsUrl } from './lib/api-client'
export { configureQueryNetworking } from './lib/query-networking'
export { secureStorage } from './lib/secure-storage'
export { WsClient } from './lib/ws-client'
export { guessImageMime, uploadImage, type UploadPrefix, type UploadResult } from './lib/uploads'
export { toast } from './lib/toast'
export { PUSH_AVAILABLE, usePushNotifications } from './lib/push'
export { usePushOptIn } from './lib/push-optin'
export { useMinuteTick } from './lib/use-minute-tick'
export { toastConfig } from './lib/toast-config'
export {
  formatDateTime,
  formatKobo,
  formatRelative,
  initials,
  isToday,
  nairaToKobo,
  orderRef,
} from './lib/format'

/* ── Auth ─────────────────────────────────────────────────────────────────── */
export {
  authService,
  type LoginPayload,
  type LoginResponse,
  type DeleteProof,
  type OtpPurpose,
  type OtpVerifyResponse,
  type RegisterCustomerPayload,
  type User,
} from './auth/services/auth.service'
export { useAuthStore } from './auth/store/auth.store'
export { useSessionNotice } from './auth/store/session-notice.store'
export { useLogin, useStartSession } from './auth/hooks/use-login'
export { useLogout } from './auth/hooks/use-logout'
export { useSession } from './auth/hooks/use-session'
export { useUpdateProfile } from './auth/hooks/use-update-profile'
export {
  loginSchema,
  registerSchema,
  type LoginFormValues,
  type RegisterFormValues,
} from './auth/schemas/auth.schemas'

/* ── Sign-in pieces shared by the redesigned apps; each app supplies its wording and layout ──── */
export { PhotoAuthFrame, AuthArt } from './auth/components/photo-auth-frame'
export { CodeBoxes, type CodeStepStyle } from './auth/components/code-boxes'
export { CodeResetFlow, type NewPasswordForm } from './auth/components/code-reset-flow'
export { PasswordField } from './auth/components/password-field'
export { useCredentialSignIn } from './auth/hooks/use-credential-sign-in'
export { useCountdown } from './auth/hooks/use-countdown'
export {
  CODE_LENGTH,
  RESEND_SECONDS,
  createLoginErrorDescriber,
  isEmail,
  loginErrorInfo,
  resendClock,
  type LoginErrorWording,
  type LoginProblem,
} from './auth/lib/sign-in'

/* ── Customer redesign (handoff Review 03): tokens, stacked logo, icons, primitives ───────── */
export * from './design'
