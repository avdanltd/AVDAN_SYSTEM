import type { PillTone } from '@avdan/ui'

export const STATUS_LABEL: Record<string, string> = {
  REQUESTED: 'Awaiting approval',
  PROCESSING: 'Sending to bank',
  PAID: 'Paid',
  REJECTED: 'Rejected',
  FAILED: 'Transfer failed',
}

export const STATUS_TONE: Record<string, PillTone> = {
  REQUESTED: 'amber',
  PROCESSING: 'blue',
  PAID: 'green',
  REJECTED: 'red',
  FAILED: 'red',
}

export const payoutRef = (id: string) => `#${id.slice(0, 8).toUpperCase()}`
