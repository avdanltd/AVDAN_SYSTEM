import { apiClient } from '@avdan/mobile'

export interface DisputeInput {
  order_id: string
  /** Short label, at most 60 characters. */
  reason: string
  /** What happened, at least 10 characters. */
  description: string
}

export interface Dispute {
  id: string
  order_id: string
  reason: string
  description: string
  status: string
  created_at: string
}

export const ordersService = {
  /** Opens a dispute on a delivered order; the server moves the order to DISPUTED and freezes escrow. */
  raiseDispute: (body: DisputeInput) => apiClient.post<Dispute>('/disputes', body),
}
