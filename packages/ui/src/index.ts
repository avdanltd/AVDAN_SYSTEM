// ─── Shadcn primitives (from src/components/ui/) ─────────────────────────────
export { Button, buttonVariants } from './components/ui/button'
export { Input } from './components/ui/input'
export { PasswordInput } from './components/ui/password-input'
export { Label } from './components/ui/label'
export {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './components/ui/card'
export { Badge, badgeVariants } from './components/ui/badge'
export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
} from './components/ui/dialog'
export {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './components/ui/dropdown-menu'
export { AddressFields } from './components/forms/address-fields'
export { StarRating } from './components/primitives/star-rating'
export {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  useFormField,
} from './components/ui/form'
export { Separator } from './components/ui/separator'
export { Skeleton } from './components/ui/skeleton'
export { Avatar, AvatarFallback, AvatarImage } from './components/ui/avatar'
export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetOverlay,
  SheetPortal,
  SheetTitle,
  SheetTrigger,
} from './components/ui/sheet'
export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from './components/ui/select'
export { Textarea } from './components/ui/textarea'
export { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs'
export { Switch } from './components/ui/switch'
export { Progress } from './components/ui/progress'
export {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from './components/ui/carousel'

// ─── Custom components (built on top of Shadcn) ───────────────────────────────
export { OrderStatusBadge, UserStatusBadge } from './components/custom/status-badge'
export { StatsCard } from './components/custom/stats-card'
export { WalletPanel } from './components/custom/wallet-panel'
export type { WalletPanelProps } from './components/custom/wallet-panel'
export { ConfirmDialog } from './components/custom/confirm-dialog'
export { DateRangeBar } from './components/custom/date-range-bar'
export { SignOutDialog } from './components/custom/sign-out-dialog'
export { AttentionAlert, SoundToggle, useAlertChime } from './components/custom/attention-alert'
export { LocationPrompt } from './components/custom/location-prompt'
export { SizeStockEditor, SizeChoice, completeStock, draftFrom, totalStock } from './components/custom/size-picker'
export type { SizeStockDraft, SizeType } from './components/custom/size-picker'
export { OptionsEditor, emptyOptions, hasOptions, optionsDraftFrom, optionsPayload, optionsTotal } from './components/custom/options-editor'
export type { OptionRow, OptionsDraft, OptionsFields, OptionsKind, OptionsPayload } from './components/custom/options-editor'
export { OptionChoice, hasPriceRange, unitsLeft, missingChoice, optionLabel } from './components/custom/option-choice'
export type { OptionStock } from './components/custom/option-choice'
export { OrderStatsCharts, type OrderStatsData } from './components/custom/order-stats-charts'
export { DataTable } from './components/custom/data-table'
export type { Column } from './components/custom/data-table'
export { PageLoader } from './components/custom/page-loader'
export { CategoryIcon } from './components/custom/category-icon'
export { Logo } from './components/custom/logo'
export { SetPasswordCard } from './components/custom/set-password-card'
export type { SetPasswordCardProps } from './components/custom/set-password-card'
export { CodeEntry } from './components/custom/code-entry'
export { CodeSignIn } from './components/custom/code-sign-in'
export { ForgotPasswordCard } from './components/custom/forgot-password-card'
export type { ForgotPasswordCardProps } from './components/custom/forgot-password-card'
export { ChangePasswordForm } from './components/custom/change-password-form'
export type { ChangePasswordFormProps } from './components/custom/change-password-form'
export { AuthSplitShell } from './components/custom/auth-split-shell'
export { ThemeProvider } from './components/custom/theme-provider'
export { ThemeToggle } from './components/custom/theme-toggle'
export { Spinner } from './components/primitives/spinner'
export { EmptyState } from './components/custom/empty-state'
export { Pagination, pageWindow } from './components/custom/pagination'
export type { PaginationProps } from './components/custom/pagination'

// ─── Feedback ─────────────────────────────────────────────────────────────────
export { ToastProvider } from './components/feedback/toast-provider'
export { toast } from './components/feedback/toast'

// ─── Utils ────────────────────────────────────────────────────────────────────
export { cn } from './lib/utils'
export { downloadCsv } from './lib/download-csv'
export { ContactSupport } from './components/custom/contact-support'
export { SupportChat, SupportThread, useSupportThread, type ChatApi, type ChatMessage } from './components/custom/support-chat'

// ─── Redesign kit (shared by the redesigned web apps) ─────────────────────────
export * from './lib/money'
export * from './lib/date'
export { BrandMark } from './components/kit/brand'
export { StatusPill, type PillTone } from './components/kit/status-pill'
export { ORDER_STATUS, OrderStatusPill, RecordStatusPill, orderStatusMeta } from './components/kit/order-status'
export { PageHeader, PageContainer, PageBody, Panel } from './components/kit/page-header'
export { StatCard } from './components/kit/stat-card'
export { StateView, InlineError, type StateArt } from './components/kit/state-view'
export { Notice, type NoticeTone } from './components/kit/notice'
export { ResponsiveDialog } from './components/kit/responsive-dialog'
export { ActionDialog, type ActionDialogProps } from './components/kit/action-dialog'
export { PasswordField } from './components/kit/password-field'
export { RecordTable, type RecordColumn, type RecordTableProps } from './components/kit/record-table'
export { FilterBar, FilterTabs, SearchInput, FilterSelect, type FilterOption } from './components/kit/filters'
export { useThemeSwitch, useTitleFlash, useOnline } from './components/kit/hooks'
export { WorkspaceShell, type WorkspaceNavItem } from './components/kit/workspace-shell'
export { AlertPill } from './components/kit/alert-pill'
export { authPhotoUrl } from './components/kit/auth-photo'
