// Expo default config plus one browser-only shim: react-native-maps, expo-notifications and expo-secure-store are native-only, so the
// web preview (used to compare screens against the design without a simulator) gets a stub.
// iOS and Android resolve the real module; nothing here changes a native bundle.
const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)
const stubs = {
  'react-native-maps': 'react-native-maps.js',
  'expo-notifications': 'expo-notifications.js',
  'expo-secure-store': 'expo-secure-store.js',
}
const upstream = config.resolver.resolveRequest

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' && stubs[moduleName]) {
    return { type: 'sourceFile', filePath: path.join(__dirname, '.web-preview', stubs[moduleName]) }
  }
  // Expo Go (AVDAN_EXPO_GO=1, dev only) cannot load expo-notifications' remote-push module.
  if (process.env.AVDAN_EXPO_GO === '1' && moduleName === 'expo-notifications') {
    return { type: 'sourceFile', filePath: path.join(__dirname, '.web-preview', stubs[moduleName]) }
  }
  return (upstream ?? context.resolveRequest)(context, moduleName, platform)
}

module.exports = config
