export interface ActivityEntry {
  id: string
  admin_id: string
  /** Name, else email, of whoever did it. */
  actor_name: string | null
  actor_role: string | null
  actor_role_label: string | null
  action: string
  resource: string
  resource_id: string | null
  /** What it became. */
  metadata: Record<string, unknown> | null
  before: Record<string, unknown> | null
  reason: string | null
  /** What it was about, in words (a vendor's name, an order number). */
  target_label: string | null
  amount_kobo: number | null
  reference: string | null
  created_at: string
}
