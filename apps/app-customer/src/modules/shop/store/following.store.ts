import { createDeviceList } from './device-list'

/** Followed stores, by vendor id (device copy, mirrored to the account while signed in). */
export const useFollowingStore = createDeviceList('avdan_following', 'vendor')
