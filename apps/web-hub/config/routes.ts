export const ROUTES = {
  home: '/',
  login: '/login',
  forgotPassword: '/forgot-password',

  incoming: '/incoming',
  orders: '/orders',
  order: (id: string) => `/orders/${id}`,
  orderQa: (id: string) => `/orders/${id}/qa`,

  analytics: '/analytics',
  profile: '/profile',
} as const
