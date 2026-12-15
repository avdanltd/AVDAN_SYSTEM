// Browser-preview stub only: expo-notifications has no web implementation for most calls.
const noop = () => undefined
const sub = () => ({ remove: noop })
const overrides = {
  getLastNotificationResponse: () => null,
  getLastNotificationResponseAsync: async () => null,
  getPermissionsAsync: async () => ({ status: 'undetermined', granted: false, canAskAgain: true }),
  requestPermissionsAsync: async () => ({ status: 'denied', granted: false, canAskAgain: false }),
  getExpoPushTokenAsync: async () => ({ data: '' }),
  getDevicePushTokenAsync: async () => ({ data: '' }),
  setNotificationChannelAsync: async () => null,
  setBadgeCountAsync: async () => true,
  getBadgeCountAsync: async () => 0,
  AndroidImportance: { MAX: 5, HIGH: 4, DEFAULT: 3, LOW: 2, MIN: 1 },
}
const mod = new Proxy(overrides, {
  get(t, k) {
    if (k === '__esModule') return true
    if (k in t) return t[k]
    if (typeof k === 'string' && /^add.*Listener$/.test(k)) return sub
    return async () => undefined
  },
})
module.exports = mod
