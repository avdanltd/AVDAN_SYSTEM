export interface CheckItem {
  key: string
  title: string
  /** The one-line check shown under the title. */
  text: string
  /** The shorter caption in the handoff's row. */
  short: string
  /** The "How to check?" example, in plain words with a real-looking case. */
  example: string
  /** Text on the green button that takes the vendor to fix this item. */
  action: string
  /** First link is the row's "View" target; the rest are extra shortcuts. */
  links: { label: string; href: string }[]
}

/**
 * The eight things a vendor confirms each day, in the handoff's order (orders first: they are
 * the only time-critical one). The keys are what the API expects on confirm; do not rename them.
 */
export const CHECK_ITEMS: CheckItem[] = [
  { key: 'orders', title: 'Orders', text: 'I will respond to all orders within 30 minutes', short: 'Respond within 30 minutes', example: 'Example: reply to new orders within 30 minutes.', action: 'Tap to see orders', links: [{ label: 'Orders', href: '/orders' }] },
  {
    key: 'prices',
    title: 'Prices',
    text: 'All my product prices are up to date',
    short: 'Check product prices', example: 'Example: check that Rice is still ₦5,000. If you changed the price, update it in Products.', action: 'Tap to fix price',
    links: [
      { label: 'Products', href: '/catalog' },
      { label: 'Inventory', href: '/catalog/inventory' },
    ],
  },
  { key: 'stock', title: 'Stock', text: 'Stock number for each product is up to date', short: 'Update available quantities', example: 'Example: if you have only 5 bags of rice left, make sure stock says 5.', action: 'Tap to fix stock', links: [{ label: 'Inventory', href: '/catalog/inventory' }] },
  {
    key: 'photos',
    title: 'Photos & description',
    text: 'My product photos are clear and match the actual product',
    short: 'Confirm listings are accurate', example: 'Example: the photo must look like the real product, not another product.', action: 'Tap to fix photos',
    links: [{ label: 'Products', href: '/catalog' }],
  },
  { key: 'pickup', title: 'Pickup location', text: 'My pickup location is up to date', short: 'Confirm the real pickup pin', example: 'Example: if you moved shop, update your address.', action: 'Tap to fix address', links: [{ label: 'Store details', href: '/profile/storefront' }] },
  { key: 'availability', title: 'Availability', text: 'My shop status is correct (Open / Closed)', short: 'Check store is open for orders', example: 'Example: if your shop is closed today, set it to Closed.', action: 'Tap to open or close shop', links: [{ label: 'Home', href: '/' }] },
  {
    key: 'prohibited',
    title: 'Prohibited items',
    text: 'I have no expired, damaged, fake, or illegal items listed',
    short: 'Remove restricted products', example: 'Example: no expired, fake or damaged products.', action: 'Tap to check products',
    links: [{ label: 'Products', href: '/catalog' }],
  },
  { key: 'payout', title: 'Payout details', text: 'My bank / payout details are up to date', short: 'Verify your bank account', example: 'Example: check that your bank name and account number are correct.', action: 'Tap to fix bank details', links: [{ label: 'Payouts', href: '/profile/payout' }] },
]
