export interface EscrowOrder {
  id: string
  total_kobo: number
  delivery_fee_kobo: number
  status: string
  customer_name: string | null
  vendor_name: string | null
  created_at: string
}
