export interface CheckItem {
  key: string
  title: string
  /** The one-line check shown under the title. */
  text: string
  /** The shorter caption in the handoff's row. */
  short: string
  /** First link is the row's "View" target; the rest are extra shortcuts. */
  links: { label: string; href: string }[]
}

/**
 * The eight things a vendor confirms each day, in the handoff's order (orders first: they are
 * the only time-critical one). The keys are what the API expects on confirm; do not rename them.
 */
export const CHECK_ITEMS: CheckItem[] = [
  { key: 'orders', title: 'Orders', text: 'I will respond to all orders within 30 minutes', short: 'Respond within 30 minutes', links: [{ label: 'Orders', href: '/orders' }] },
  {
    key: 'prices',
    title: 'Prices',
    text: 'All my product prices are up to date',
    short: 'Check product prices',
    links: [
      { label: 'Products', href: '/catalog' },
      { label: 'Inventory', href: '/catalog/inventory' },
    ],
  },
  { key: 'stock', title: 'Stock', text: 'Stock number for each product is up to date', short: 'Update available quantities', links: [{ label: 'Inventory', href: '/catalog/inventory' }] },
  {
    key: 'photos',
    title: 'Photos & description',
    text: 'My product photos are clear and match the actual product',
    short: 'Confirm listings are accurate',
    links: [{ label: 'Products', href: '/catalog' }],
  },
  { key: 'pickup', title: 'Pickup location', text: 'My pickup location is up to date', short: 'Confirm the real pickup pin', links: [{ label: 'Store details', href: '/profile/storefront' }] },
  { key: 'availability', title: 'Availability', text: 'My shop status is correct (Open / Closed)', short: 'Check store is open for orders', links: [{ label: 'Home', href: '/' }] },
  {
    key: 'prohibited',
    title: 'Prohibited items',
    text: 'I have no expired, damaged, fake, or illegal items listed',
    short: 'Remove restricted products',
    links: [{ label: 'Products', href: '/catalog' }],
  },
  { key: 'payout', title: 'Payout details', text: 'My bank / payout details are up to date', short: 'Verify your bank account', links: [{ label: 'Payouts', href: '/profile/payout' }] },
]
