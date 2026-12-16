import { formatDay, formatTime } from '@avdan/ui'

/** Axis label for a Lagos bucket: the hour over 24 hours, otherwise day and month. */
export function bucketLabel(period: string, hourly = false): string {
  return hourly ? formatTime(period) : formatDay(period).replace(/ \d{4}$/, '')
}
