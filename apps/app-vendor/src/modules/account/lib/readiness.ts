import type { Href } from 'expo-router'

import type { VendorDetail } from '@/modules/vendor/types'

export interface ReadinessItem {
  key: string
  label: string
  done: boolean
  /** The form that fixes it. */
  href: Href
}

const has = (v: string | null | undefined) => Boolean(v && v.trim())

/**
 * The seven things AVDAN looks at before a store is approved, in the order the handoff shows
 * them. Each links to the screen where it is fixed: store details (location, address, pin,
 * description, logo), profile (phone) or the payout account.
 */
export function readinessItems(vendor: VendorDetail, phone: string | null | undefined): ReadinessItem[] {
  return [
    { key: 'pickup', label: 'Pickup location', done: has(vendor.state) && has(vendor.city) && has(vendor.lga), href: '/profile/storefront' },
    { key: 'street', label: 'Street address', done: has(vendor.street), href: '/profile/storefront' },
    { key: 'pin', label: 'Location pin', done: vendor.lat !== null && vendor.lng !== null, href: '/profile/storefront' },
    { key: 'description', label: 'Store description', done: has(vendor.description), href: '/profile/storefront' },
    { key: 'phone', label: 'Phone number', done: has(phone), href: '/profile/edit' },
    { key: 'logo', label: 'Store logo', done: has(vendor.logo_url), href: '/profile/storefront' },
    { key: 'payout', label: 'Payout account', done: vendor.has_payout_account, href: '/profile/payout' },
  ]
}
