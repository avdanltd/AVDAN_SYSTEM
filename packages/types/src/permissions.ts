// GENERATED from apps/api/core/permissions.py by apps/api/scripts/export_permissions.py.
// Do not edit by hand: change the Python table and run the script.

export const STAFF_ROLES = ["super_admin", "customer_service", "sales", "logistics", "finance", "marketing"] as const
export type StaffRole = (typeof STAFF_ROLES)[number]

export const ROLE_LABELS: Record<string, string> = {
  "super_admin": "Super Admin",
  "customer_service": "Customer Service",
  "sales": "Sales",
  "logistics": "Logistics",
  "finance": "Finance",
  "marketing": "Marketing",
  "agent": "Hub Agent",
  "rider": "Rider",
  "vendor": "Vendor",
  "customer": "Customer"
}

export const ROLE_DESCRIPTIONS: Record<string, string> = {
  "super_admin": "Full access to everything, including staff, roles, Config and approvals.",
  "customer_service": "Support inbox and disputes (respond only). View-only on orders, vendors, products, dispatch and users, with contact details hidden.",
  "sales": "Vendors (approve, edit, suspend), products and categories. View-only on orders, dispatch and sales figures.",
  "logistics": "Dispatch, hubs and delivery status updates. View-only on vendors, products and customer delivery details.",
  "finance": "Access to Payouts, Escrow and Financial Tracker, plus full financial dashboards. View-only on orders, vendors and disputes.",
  "marketing": "Promotions and draft push notifications (Super Admin approves). View-only on products, vendors, orders and campaign figures.",
  "agent": "Hub agent: receives and checks parcels at a hub. Not an admin portal role.",
  "rider": "Rider: delivers orders from the rider app. Not an admin portal role."
}

export const ROLE_PERMISSIONS: Record<string, readonly string[]> = {
  "super_admin": [
    "analytics:money",
    "analytics:view",
    "audit:view",
    "categories:edit",
    "categories:view",
    "config:edit",
    "config:view",
    "dashboard:money",
    "dashboard:view",
    "dispatch:edit",
    "dispatch:view",
    "disputes:resolve",
    "disputes:respond",
    "disputes:view",
    "escrow:edit",
    "escrow:view",
    "finance:edit",
    "finance:view",
    "hubs:edit",
    "hubs:view",
    "notifications:draft",
    "notifications:send",
    "orders:override",
    "orders:status",
    "orders:view",
    "payouts:edit",
    "payouts:view",
    "products:delete",
    "products:edit",
    "products:view",
    "promotions:approve",
    "promotions:edit",
    "promotions:finance",
    "promotions:view",
    "reviews:edit",
    "reviews:view",
    "staff:manage",
    "support:edit",
    "support:view",
    "users:email",
    "users:manage",
    "users:money",
    "users:phone",
    "users:view",
    "vendors:approve",
    "vendors:bank",
    "vendors:edit",
    "vendors:restore",
    "vendors:sensitive",
    "vendors:view"
  ],
  "customer_service": [
    "categories:view",
    "dispatch:view",
    "disputes:respond",
    "disputes:view",
    "hubs:view",
    "orders:view",
    "products:view",
    "promotions:view",
    "reviews:view",
    "support:edit",
    "support:view",
    "users:view",
    "vendors:view"
  ],
  "sales": [
    "analytics:view",
    "categories:edit",
    "categories:view",
    "dashboard:view",
    "dispatch:view",
    "hubs:view",
    "orders:view",
    "products:edit",
    "products:view",
    "promotions:view",
    "reviews:view",
    "users:view",
    "vendors:approve",
    "vendors:edit",
    "vendors:view"
  ],
  "logistics": [
    "analytics:view",
    "dashboard:view",
    "dispatch:edit",
    "dispatch:view",
    "hubs:edit",
    "hubs:view",
    "orders:status",
    "orders:view",
    "products:view",
    "reviews:view",
    "users:phone",
    "users:view",
    "vendors:view"
  ],
  "finance": [
    "analytics:money",
    "analytics:view",
    "categories:view",
    "dashboard:money",
    "dashboard:view",
    "dispatch:view",
    "disputes:view",
    "escrow:edit",
    "escrow:view",
    "finance:edit",
    "finance:view",
    "hubs:view",
    "orders:view",
    "payouts:edit",
    "payouts:view",
    "products:view",
    "promotions:finance",
    "promotions:view",
    "reviews:view",
    "users:money",
    "users:view",
    "vendors:bank",
    "vendors:view"
  ],
  "marketing": [
    "analytics:view",
    "categories:view",
    "dashboard:view",
    "notifications:draft",
    "orders:view",
    "products:view",
    "promotions:edit",
    "promotions:view",
    "reviews:view",
    "users:view",
    "vendors:view"
  ]
}

export const ALL_PERMISSIONS: readonly string[] = [
  "analytics:money",
  "analytics:view",
  "audit:view",
  "categories:edit",
  "categories:view",
  "config:edit",
  "config:view",
  "dashboard:money",
  "dashboard:view",
  "dispatch:edit",
  "dispatch:view",
  "disputes:resolve",
  "disputes:respond",
  "disputes:view",
  "escrow:edit",
  "escrow:view",
  "finance:edit",
  "finance:view",
  "hubs:edit",
  "hubs:view",
  "notifications:draft",
  "notifications:send",
  "orders:override",
  "orders:status",
  "orders:view",
  "payouts:edit",
  "payouts:view",
  "products:delete",
  "products:edit",
  "products:view",
  "promotions:approve",
  "promotions:edit",
  "promotions:finance",
  "promotions:view",
  "reviews:edit",
  "reviews:view",
  "staff:manage",
  "support:edit",
  "support:view",
  "users:email",
  "users:manage",
  "users:money",
  "users:phone",
  "users:view",
  "vendors:approve",
  "vendors:bank",
  "vendors:edit",
  "vendors:restore",
  "vendors:sensitive",
  "vendors:view"
]

/** Old names an unexpired sign-in may still carry. */
const LEGACY: Record<string, string> = { admin: 'super_admin', support: 'customer_service' }

export function normalizeRole(role: string | null | undefined): string {
  return LEGACY[role ?? ''] ?? role ?? ''
}

export function isStaffRole(role: string | null | undefined): boolean {
  return (STAFF_ROLES as readonly string[]).includes(normalizeRole(role))
}

/** True when the role holds at least one of the permissions. */
export function roleCan(role: string | null | undefined, ...permissions: string[]): boolean {
  const held = ROLE_PERMISSIONS[normalizeRole(role)] ?? []
  return permissions.some((p) => held.includes(p))
}
