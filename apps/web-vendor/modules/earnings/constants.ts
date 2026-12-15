import type { PayoutStatus } from '@avdan/types'

/** Labels come from the approved design (design-tokens.json: transfers / activity). */
export const TRANSFER_LABEL: Record<PayoutStatus, string> = {
  REQUESTED: 'Awaiting approval',
  PROCESSING: 'Sending to bank',
  PAID: 'Paid',
  REJECTED: 'Rejected',
  FAILED: 'Transfer failed',
}

export const TRANSFER_TONE: Record<PayoutStatus, 'warning' | 'info' | 'success' | 'danger'> = {
  REQUESTED: 'warning',
  PROCESSING: 'info',
  PAID: 'success',
  REJECTED: 'danger',
  FAILED: 'danger',
}

export const ENTRY_LABEL: Record<string, string> = {
  ORDER_CREDIT: 'Earning added',
  WITHDRAWAL_HOLD: 'Withdrawal requested',
  WITHDRAWAL_RELEASE: 'Returned to available',
  WITHDRAWAL_REVERSAL: 'Transfer failed — returned',
}

export const PAGE_SIZE = 20

/** Backend error code when the vendor has no verified bank account to pay into. */
export const PAYOUT_NOT_CONFIGURED = 'VENDOR_PAYOUT_NOT_CONFIGURED'
