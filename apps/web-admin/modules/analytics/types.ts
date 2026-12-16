export interface PlatformOverview {
  active_orders: number
  riders_online: number
  revenue_today_kobo: number
  /** AVDAN's earnings released today (Lagos day). */
  released_revenue_today_kobo: number
  gmv_today_kobo: number
  gmv_total_kobo: number
  orders_today: number
  pending_disputes: number
}

/** How far back the order charts look. */
export type VolumeRange = '24h' | '7d' | '30d'

export interface OrderVolumePoint {
  period: string
  order_count: number
  volume_kobo: number
  /** AVDAN's earnings released in this bucket. */
  released_revenue_kobo: number
}

export interface OrderVolumeResponse {
  data: OrderVolumePoint[]
  /** Total released earnings over `data`. */
  released_revenue_kobo: number
}

export interface OnlineRider {
  id: string
  name: string | null
  phone: string | null
  vehicle_type: string | null
  lat: number | null
  lng: number | null
  last_seen: string
  active_assignments: number
}

/** How far the rider is from a point: "road" from the routing service, else "straight" line. */
export interface Leg {
  distance_m: number
  duration_s: number | null
  method: 'road' | 'straight'
}

export interface Party {
  name: string | null
  phone: string | null
  address: string | null
  lat: number | null
  lng: number | null
}

export interface Assignment {
  order_id: string
  status: string
  created_at: string
  vendor: Party
  customer: Party
  to_vendor: Leg | null
  to_customer: Leg | null
}

export interface RiderLive {
  rider: OnlineRider
  online: boolean
  assignment_count: number
  assignments: Assignment[]
}

export interface RevenueRow {
  order_id: string
  vendor_name: string | null
  state: 'released' | 'pending'
  at: string
  order_total_kobo: number
  markup_kobo: number
  commission_kobo: number
  delivery_cut_kobo: number
  revenue_kobo: number
}

export interface RevenueBreakdown {
  date: string
  /** AVDAN's earnings released that day, by release event. */
  released_revenue_kobo: number
  released_kobo: number
  pending_kobo: number
  released_count: number
  pending_count: number
  rows: RevenueRow[]
}

export interface GmvBreakdown {
  date_from: string | null
  date_to: string | null
  gmv_kobo: number
  delivery_kobo: number
  orders: number
  average_order_kobo: number
  by_day: { day: string; orders: number; gmv_kobo: number }[]
  by_vendor: { vendor_id: string; vendor_name: string | null; orders: number; gmv_kobo: number }[]
  by_status: { status: string; orders: number; gmv_kobo: number }[]
}
