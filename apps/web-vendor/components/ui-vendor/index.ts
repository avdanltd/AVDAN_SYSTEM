/**
 * Vendor web building blocks (owner: shell/foundation slice). Import from '@/components/ui-vendor'.
 * Stable API; add, do not change.
 *
 *  money.ts
 *    formatNaira(kobo)            "₦2,500" / "₦2,500.50" ("—" for null / non-finite)
 *    formatNairaSigned(kobo)      "+₦1,000" / "-₦1,000" (wallet entries)
 *    nairaTextToKobo(text)        exact decimal naira text -> integer kobo, or null if invalid
 *    koboToNairaText(kobo)        editable naira text, no separators
 *    badgeCount(n)                null at 0, "99+" above 99
 *  brand.tsx        BrandMark            the original stacked AVDAN logo (webp, never redrawn)
 *  status-pill.tsx  StatusPill, PillTone ('neutral'|'blue'|'green'|'amber'|'red'|'purple')
 *  page-header.tsx  PageHeader {title, description?, actions?}, PageContainer (1376px), Panel (16px card)
 *  stat-card.tsx    StatCard {label, value, hint?, icon?, tone?: 'default'|'blue', loading?, href?}
 *  empty-state.tsx  EmptyState {art, title, message?, action?, secondary?}, InlineError {message, onRetry}
 *  notice.tsx       Notice {tone: 'blue'|'gold'|'red'|'green', icon?, action?, onDismiss?, urgent?}
 *  responsive-dialog.tsx  ResponsiveDialog {open, onOpenChange, title, description?, footer?, wide?}
 *                   (dialog >= 640px, bottom sheet below, pinned safe-area footer)
 *  password-field.tsx PasswordField   Input with labelled 44px show/hide toggle (forwards ref, RHF-friendly)
 *  vendor-status.ts useVendorAccount() -> {status, isActive, isReadOnly, ...}; canSell/readOnly rules
 *
 * Tokens: semantic colours are Tailwind utilities (bg-primary, text-success, bg-warning-muted,
 * bg-info-muted, text-destructive, brand-accent). Purple: bg-[hsl(var(--purple-muted))].
 * Class `tnum` = tabular numerals. Focus ring is global (3px, 3px offset). 44px targets: use
 * `min-h-11` / `h-11 w-11` on interactive elements.
 */
export {
  formatNaira,
  formatNairaSigned,
  nairaTextToKobo,
  koboToNairaText,
  badgeCount,
  BrandMark,
  StatusPill,
  type PillTone,
  PageHeader,
  PageContainer,
  Panel,
  StateView as EmptyState,
  InlineError,
  type StateArt,
  Notice,
  type NoticeTone,
  ResponsiveDialog,
  PasswordField,
} from '@avdan/ui'
export * from './vendor-status'
export { StatCard } from './stat-card'
