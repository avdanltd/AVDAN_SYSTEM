import { createDeviceList } from './device-list'

/** Saved products (device-local until the account endpoint exists, like web-customer). */
export const useWishlistStore = createDeviceList('avdan_wishlist')
