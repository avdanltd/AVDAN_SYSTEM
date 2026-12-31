import {
  AlertTriangle,
  BarChart2,
  Building2,
  History,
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
  /** Shown only to roles holding this permission. */
  permission: string
}

export const navGroups: { heading: string; items: NavItem[] }[] = [
  {
    heading: 'Workspace',
    items: [
      { label: 'Dashboard', href: ROUTES.home, icon: LayoutDashboard, permission: 'dashboard:view' },
      { label: 'Analytics', href: ROUTES.analytics, icon: BarChart2, permission: 'analytics:view' },
    ],
  },
  {
    heading: 'Work queues',
    items: [
      { label: 'Dispatch', href: ROUTES.dispatch, icon: Truck, attention: 'dispatch', permission: 'dispatch:view' },
      { label: 'Vendors', href: ROUTES.vendors, icon: Store, attention: 'vendors', permission: 'vendors:view' },
      { label: 'Products', href: ROUTES.products, icon: PackageCheck, attention: 'products', permission: 'products:view' },
      { label: 'Support inbox', href: ROUTES.support, icon: MessageSquare, permission: 'support:view' },
      { label: 'Disputes', href: ROUTES.disputes, icon: AlertTriangle, attention: 'disputes', permission: 'disputes:view' },
      { label: 'Payouts', href: ROUTES.payouts, icon: Wallet, attention: 'payouts', permission: 'payouts:view' },
    ],
  },
  {
    heading: 'Records',
    items: [
      { label: 'Orders', href: ROUTES.orders, icon: ShoppingBag, permission: 'orders:view' },
      { label: 'Users', href: ROUTES.users, icon: Users, permission: 'users:view' },
      { label: 'Categories', href: ROUTES.categories, icon: Tag, permission: 'categories:view' },
      { label: 'Reviews', href: ROUTES.reviews, icon: Star, permission: 'reviews:view' },
      { label: 'Hubs', href: ROUTES.hubs, icon: Building2, permission: 'hubs:view' },
    ],
  },
  {
    heading: 'Finance & platform',
    items: [
      { label: 'Escrow', href: ROUTES.escrow, icon: Lock, permission: 'escrow:view' },
      { label: 'Financial Tracker', href: ROUTES.finance, icon: Landmark, permission: 'finance:view' },
      { label: 'Activity log', href: ROUTES.activity, icon: History, permission: 'audit:view' },
      { label: 'Config', href: ROUTES.config, icon: Settings, permission: 'config:view' },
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
