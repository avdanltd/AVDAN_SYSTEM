export const ROUTES = {
  home: '/',
  login: '/login',
  register: '/register',
  forgotPassword: '/forgot-password',

  orders: '/orders',
  order: (id: string) => `/orders/${id}`,

  products: '/products',
  product: (id: string) => `/products/${id}`,
  newProduct: '/products/new',

  inventory: '/inventory',

  earnings: '/earnings',
  profile: '/profile',
  notifications: '/notifications',
  messages: '/messages',
  branches: '/branches',
} as const
