import { createDeviceList } from './device-list'

/** Saved products: the device copy, mirrored to the account while signed in. */
export const useWishlistStore = createDeviceList('avdan_wishlist', 'product')
