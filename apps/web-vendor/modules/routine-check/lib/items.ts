import { ROUTES } from '@/config/routes'

export interface CheckItem {
  key: string
  title: string
  text: string
  /** The "How to check?" example, in plain words with a real-looking case. */
  example: string
  /** The first link is the main green button; any others are smaller extras. */
  links: { label: string; href: string }[]
}

/** The eight things a vendor confirms each day. The keys are what the API expects. */
export const CHECK_ITEMS: CheckItem[] = [
  {
    key: 'prices',
    title: 'Prices',
    text: 'All my product prices are up to date',
    example: 'Example: check that Rice is still ₦5,000. If you changed the price, update it in Products.',
    links: [
      { label: 'Tap to fix price', href: ROUTES.products },
      { label: 'Quick edit', href: ROUTES.inventory },
    ],
  },
  {
    key: 'stock',
    title: 'Stock',
    text: 'Stock number for each product is up to date',
    example: 'Example: if you have only 5 bags of rice left, make sure stock says 5.',
    links: [{ label: 'Tap to fix stock', href: ROUTES.inventory }],
  },
  {
    key: 'photos',
    title: 'Photos & Description',
    text: 'My product photos are clear and match the actual product',
    example: 'Example: the photo must look like the real product, not another product.',
    links: [{ label: 'Tap to fix photos', href: ROUTES.products }],
  },
  {
    key: 'pickup',
    title: 'Pickup Location',
    text: 'My pickup location is up to date',
    example: 'Example: if you moved shop, update your address.',
    links: [{ label: 'Tap to fix address', href: ROUTES.profile }],
  },
  {
    key: 'availability',
    title: 'Availability',
    text: 'My shop status is correct (Open / Closed)',
    example: 'Example: if your shop is closed today, set it to Closed.',
    links: [{ label: 'Tap to open or close shop', href: ROUTES.profile }],
  },
  {
    key: 'orders',
    title: 'Orders',
    text: 'I will respond to all orders within 15 minutes',
    example: 'Example: reply to new orders within 15 minutes.',
    links: [{ label: 'Tap to see orders', href: ROUTES.orders }],
  },
  {
    key: 'prohibited',
    title: 'Prohibited Items',
    text: 'I have no expired, damaged, fake, or illegal items listed',
    example: 'Example: no expired, fake or damaged products.',
    links: [{ label: 'Tap to check products', href: ROUTES.products }],
  },
  {
    key: 'payout',
    title: 'Payout Details',
    text: 'My bank / payout details are up to date',
    example: 'Example: check that your bank name and account number are correct.',
    links: [{ label: 'Tap to fix bank details', href: ROUTES.earnings }],
  },
]
