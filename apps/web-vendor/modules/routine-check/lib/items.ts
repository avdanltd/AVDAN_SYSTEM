import { ROUTES } from '@/config/routes'

export interface CheckItem {
  key: string
  title: string
  text: string
  links: { label: string; href: string }[]
}

/** The eight things a vendor confirms each day. The keys are what the API expects. */
export const CHECK_ITEMS: CheckItem[] = [
  {
    key: 'prices',
    title: 'Prices',
    text: 'All my product prices are up to date',
    links: [
      { label: 'Products', href: ROUTES.products },
      { label: 'Inventory', href: ROUTES.inventory },
    ],
  },
  {
    key: 'stock',
    title: 'Stock',
    text: 'Stock number for each product is up to date',
    links: [{ label: 'Inventory', href: ROUTES.inventory }],
  },
  {
    key: 'photos',
    title: 'Photos & Description',
    text: 'My product photos are clear and match the actual product',
    links: [{ label: 'Products', href: ROUTES.products }],
  },
  {
    key: 'pickup',
    title: 'Pickup Location',
    text: 'My pickup location is up to date',
    links: [{ label: 'Settings', href: ROUTES.profile }],
  },
  {
    key: 'availability',
    title: 'Availability',
    text: 'My shop status is correct (Open / Closed)',
    links: [{ label: 'Settings', href: ROUTES.profile }],
  },
  {
    key: 'orders',
    title: 'Orders',
    text: 'I will respond to all orders within 30 minutes',
    links: [{ label: 'Orders', href: ROUTES.orders }],
  },
  {
    key: 'prohibited',
    title: 'Prohibited Items',
    text: 'I have no expired, damaged, fake, or illegal items listed',
    links: [{ label: 'Products', href: ROUTES.products }],
  },
  {
    key: 'payout',
    title: 'Payout Details',
    text: 'My bank / payout details are up to date',
    links: [{ label: 'Payouts', href: ROUTES.earnings }],
  },
]
