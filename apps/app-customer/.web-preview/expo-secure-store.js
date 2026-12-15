// Browser-preview stub only: backs SecureStore with localStorage so sign-in and the theme
// preference work in the web preview. Native builds use the real Keychain/Keystore module.
const k = (key) => `preview:${key}`
module.exports = {
  __esModule: true,
  getItemAsync: async (key) => window.localStorage.getItem(k(key)),
  setItemAsync: async (key, value) => window.localStorage.setItem(k(key), value),
  deleteItemAsync: async (key) => window.localStorage.removeItem(k(key)),
  getItem: (key) => window.localStorage.getItem(k(key)),
  setItem: (key, value) => window.localStorage.setItem(k(key), value),
  AFTER_FIRST_UNLOCK: 0, WHEN_UNLOCKED: 1,
}
