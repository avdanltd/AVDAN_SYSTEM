import type { AdminDispute, DisputeOrder } from '../types'

export const shortRef = (id: string) => `#${id.slice(0, 8).toUpperCase()}`

export const words = (value: string) => value.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

/** `raised_by` is a user id, and only the order's customer or its vendor can raise a dispute. */
export function raisedBy(dispute: AdminDispute, order: DisputeOrder | undefined): string {
  if (!order) return '—'
  const customer = dispute.raised_by === order.customer_id
  const name = customer ? order.customer_name : order.vendor_name
  const role = customer ? 'Customer' : 'Vendor'
  return name ? `${name} (${role.toLowerCase()})` : role
}
