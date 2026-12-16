import { formatAgo, formatDateTime, formatNaira } from '@avdan/ui'

/** Money comes from the API as integer kobo; this is the only place it becomes text. */
export function formatKobo(kobo: number): string {
  return formatNaira(kobo)
}

/** Date and time in Lagos (WAT). */
export function formatDate(iso: string): string {
  return formatDateTime(iso)
}

export function formatRelativeTime(iso: string): string {
  return formatAgo(iso)
}
