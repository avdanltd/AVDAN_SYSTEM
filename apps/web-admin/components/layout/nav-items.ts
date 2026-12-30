import {
  AlertTriangle,
  BarChart2,
  Building2,
  Landmark,
  LayoutDashboard,
  MessageSquare,
  Lock,
  PackageCheck,
  Settings,
  ShoppingBag,
  Star,
  Store,
  Tag,
  Truck,
  Users,
  Wallet,
} from 'lucide-react'

import { ROUTES } from '@/config/routes'
import type { Attention } from '@/modules/attention/services/attention.service'

export interface NavItem {
  label: string
  href: string
  icon: typeof Users
  /** Which waiting-for-action count this destination shows. */
  attention?: keyof Attention
  adminOnly?: boolean
}

export const navGroups: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Workspace',
    items: [
      { label: 'Dashboard', href: ROUTES.home, icon: LayoutDashboard },
      { label: 'Analytics', href: ROUTES.analytics, icon: BarChart2 },
    ],
  },
  {
    heading: 'Work queues',
    items: [
      { label: 'Dispatch', href: ROUTES.dispatch, icon: Truck, attention: 'dispatch' },
      { label: 'Vendors', href: ROUTES.vendors, icon: Store, attention: 'vendors' },
      { label: 'Products', href: ROUTES.products, icon: PackageCheck, attention: 'products' },
      { label: 'Support inbox', href: ROUTES.support, icon: MessageSquare },
      { label: 'Disputes', href: ROUTES.disputes, icon: AlertTriangle, attention: 'disputes' },
      { label: 'Payouts', href: ROUTES.payouts, icon: Wallet, attention: 'payouts', adminOnly: true },
    ],
  },
  {
    heading: 'Records',
    items: [
      { label: 'Orders', href: ROUTES.orders, icon: ShoppingBag },
      { label: 'Users', href: ROUTES.users, icon: Users },
      { label: 'Categories', href: ROUTES.categories, icon: Tag },
      { label: 'Reviews', href: ROUTES.reviews, icon: Star, adminOnly: true },
      { label: 'Hubs', href: ROUTES.hubs, icon: Building2 },
    ],
  },
  {
    heading: 'Finance & platform',
    items: [
      { label: 'Escrow', href: ROUTES.escrow, icon: Lock },
      { label: 'Financial Tracker', href: ROUTES.finance, icon: Landmark },
      { label: 'Config', href: ROUTES.config, icon: Settings },
    ],
  },
]

const items = navGroups.flatMap((g) => g.items)

/** Pages with no menu entry, and the menu entry each belongs under. */
const CHILD_PAGES: { prefix: string; parent: string; label: string }[] = [
  { prefix: '/orders/active', parent: ROUTES.orders, label: 'Active orders' },
  { prefix: '/orders/', parent: ROUTES.orders, label: 'Order detail' },
  { prefix: '/vendors/', parent: ROUTES.vendors, label: 'Vendor profile' },
  { prefix: '/products/vendor/', parent: ROUTES.products, label: 'Vendor products' },
  { prefix: '/disputes/', parent: ROUTES.disputes, label: 'Dispute detail' },
  { prefix: '/finance/', parent: ROUTES.finance, label: 'Financial record' },
  { prefix: '/riders/', parent: ROUTES.dispatch, label: 'Rider live view' },
  { prefix: '/riders', parent: ROUTES.dispatch, label: 'Riders online' },
  { prefix: '/revenue', parent: ROUTES.home, label: 'Revenue' },
  { prefix: '/gmv', parent: ROUTES.home, label: 'Total GMV' },
]

/** The menu entry to highlight and the breadcrumb for a path. */
export function locate(pathname: string): { current: NavItem | null; page: string } {
  const child = CHILD_PAGES.find((c) => pathname.startsWith(c.prefix))
  if (child) return { current: items.find((i) => i.href === child.parent) ?? null, page: child.label }
  const item = items.find((i) => i.href === pathname) ?? null
  if (item) return { current: item, page: item.label }
  const other: Record<string, string> = { [ROUTES.notifications]: 'Notifications', [ROUTES.profile]: 'Profile' }
  return { current: null, page: other[pathname] ?? 'Page not found' }
}
