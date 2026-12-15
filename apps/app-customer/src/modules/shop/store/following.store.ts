import { createDeviceList } from './device-list'

/** Followed stores, by vendor id (device-local until the account endpoint exists). */
export const useFollowingStore = createDeviceList('avdan_following')
