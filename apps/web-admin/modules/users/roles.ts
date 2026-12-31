import { ROLE_LABELS } from '@avdan/types'

/** Role filters on the Users page, in display order. The staff ones are shown only to a Super
 *  Admin, because nobody else may see staff accounts. */
export const ROLE_FILTERS: { value: string; label: string; staff?: boolean }[] = [
  { value: 'customer', label: 'Customers' },
  { value: 'vendor', label: 'Vendors' },
  { value: 'rider', label: 'Riders' },
  { value: 'agent', label: 'Hub agents' },
  { value: 'customer_service', label: 'Customer Service', staff: true },
  { value: 'sales', label: 'Sales', staff: true },
  { value: 'logistics', label: 'Logistics', staff: true },
  { value: 'finance', label: 'Finance', staff: true },
  { value: 'marketing', label: 'Marketing', staff: true },
  { value: 'super_admin', label: 'Super Admins', staff: true },
]

/** The roles offered when creating an account, in this order. */
export const CREATE_ROLES = [
  'super_admin',
  'customer_service',
  'sales',
  'logistics',
  'finance',
  'marketing',
  'agent',
  'rider',
] as const

/** Admin portal roles a Super Admin can move someone between. */
export const STAFF_ROLE_VALUES = ['super_admin', 'customer_service', 'sales', 'logistics', 'finance', 'marketing'] as const

export const roleLabel = (role: string): string => ROLE_LABELS[role] ?? role
