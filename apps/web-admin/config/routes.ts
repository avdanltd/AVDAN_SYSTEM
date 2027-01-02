export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',

  support: '/support',

  users: '/users',
  user: (id: string) => `/users/${id}`,

  orders: '/orders',
  activeOrders: '/orders/active',
  order: (id: string) => `/orders/${id}`,

  categories: '/categories',

  vendors: '/vendors',
  products: '/products',
  productsOfVendor: (vendorId: string) => `/products/vendor/${vendorId}`,
  vendor: (id: string) => `/vendors/${id}`,

  disputes: '/disputes',
  dispute: (id: string) => `/disputes/${id}`,

  escrow: '/escrow',
  payouts: '/payouts',
  reviews: '/reviews',
  finance: '/finance',
  dispatch: '/dispatch',
  onlineRiders: '/riders',
  rider: (id: string) => `/riders/${id}`,
  revenue: '/revenue',
  gmv: '/gmv',
  hubs: '/hubs',
  analytics: '/analytics',
  config: '/config',
  activity: '/activity',
  notifications: '/notifications',
  profile: '/profile',
} as const
