import { isStaffRole, normalizeRole, roleCan } from '@avdan/types'

/** Which permission opens each page. The first prefix that matches wins, so list the specific
 *  paths before the general ones. A page not listed here is open to every staff role. The API
 *  enforces the same permissions on its own; this only keeps people off pages they can't use. */
const PAGE_ACCESS: { prefix: string; any: string[] }[] = [
  { prefix: '/revenue', any: ['dashboard:money', 'analytics:money'] },
  { prefix: '/gmv', any: ['dashboard:money', 'analytics:money'] },
  { prefix: '/analytics', any: ['analytics:view'] },
  { prefix: '/dispatch', any: ['dispatch:view'] },
  { prefix: '/riders', any: ['dispatch:view'] },
  { prefix: '/vendors', any: ['vendors:view'] },
  { prefix: '/products', any: ['products:view'] },
  { prefix: '/support', any: ['support:view'] },
  { prefix: '/disputes', any: ['disputes:view'] },
  { prefix: '/payouts', any: ['payouts:view'] },
  { prefix: '/orders', any: ['orders:view'] },
  { prefix: '/users', any: ['users:view'] },
  { prefix: '/categories', any: ['categories:view'] },
  { prefix: '/reviews', any: ['reviews:view'] },
  { prefix: '/hubs', any: ['hubs:view'] },
  { prefix: '/escrow', any: ['escrow:view'] },
  { prefix: '/finance', any: ['finance:view'] },
  { prefix: '/config', any: ['config:view'] },
  { prefix: '/activity', any: ['audit:view'] },
]

/** Where a role lands when it has no Dashboard, in order of preference. */
const LANDING_ORDER = ['/', '/support', '/dispatch', '/orders', '/vendors', '/finance', '/payouts', '/products', '/users']

export function canOpenPath(role: string | null | undefined, pathname: string): boolean {
  if (!isStaffRole(role)) return false
  if (pathname === '/') return roleCan(role, 'dashboard:view')
  const rule = PAGE_ACCESS.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`))
  return rule ? roleCan(role, ...rule.any) : true
}

/** The first page this role may open: the Dashboard if it has one. */
export function landingFor(role: string | null | undefined): string {
  return LANDING_ORDER.find((p) => canOpenPath(role, p)) ?? '/profile'
}

export { normalizeRole }
