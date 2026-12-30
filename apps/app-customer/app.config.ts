import type { ExpoConfig } from 'expo/config'

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8000'
const WS_URL = process.env.EXPO_PUBLIC_WS_URL ?? 'ws://localhost:8000/ws'
// Path to the Firebase `google-services.json` for Android push — an EAS "file" env var in cloud
// builds. Optional: without it the build still succeeds and push registration is skipped at
// runtime (see PUSH_AVAILABLE in @avdan/mobile), because Android can't get a push token without
// Firebase compiled in.
const GOOGLE_SERVICES_JSON = process.env.GOOGLE_SERVICES_JSON

const config: ExpoConfig = {
  name: 'AVDAN',
  slug: 'app-customer',
  owner: 'avdan-ltd',
  version: '1.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  // Paystack redirects here when checkout finishes. Must match
  // `payment_callback_url_mobile` in the API settings, or the browser will not hand control back.
  scheme: 'avdancustomer',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#ffffff',
  // OTA updates (EAS Update): a build only receives updates made for the same app version.
  runtimeVersion: { policy: 'appVersion' },
  updates: { url: 'https://u.expo.dev/3bb6b962-86e7-4622-b6be-45febf7e8dfa' },
  extra: {
    apiUrl: API_URL,
    wsUrl: WS_URL,
    hasPushConfig: Boolean(GOOGLE_SERVICES_JSON),
    // Lets the JS side skip mounting the native Google map when this Android build has no key
    // (the SDK throws on a missing key rather than rendering blank). iPhones use Apple Maps.
    hasAndroidMapsKey: Boolean(process.env.GOOGLE_MAPS_API_KEY_ANDROID),
    eas: {
      projectId: '3bb6b962-86e7-4622-b6be-45febf7e8dfa',
    },
  },
  ios: {
    icon: './assets/images/icon.png',
    bundleIdentifier: 'com.avdanstore.customer',
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSLocationWhenInUseUsageDescription:
        'AVDAN uses your location to suggest a delivery address and to work out delivery fees by distance.',
    },
  },
  android: {
    ...(GOOGLE_SERVICES_JSON ? { googleServicesFile: GOOGLE_SERVICES_JSON } : {}),
    package: 'com.avdanstore.customer',
    adaptiveIcon: {
      backgroundColor: '#06144E',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
    // Android's Google Maps SDK needs a key in the manifest at build time (an EAS secret, never in git).
    config: {
      googleMaps: {
        apiKey: process.env.GOOGLE_MAPS_API_KEY_ANDROID,
      },
    },
  },
  web: {
    output: 'static',
    favicon: './assets/images/favicon.png',
  },
  plugins: [
    'expo-router',
    'expo-font',
    'expo-secure-store',
    [
      'expo-image-picker',
      { photosPermission: 'AVDAN needs photo access so you can send a photo to AVDAN Support.' },
    ],
    [
      'expo-location',
      { locationWhenInUsePermission: 'AVDAN uses your location to suggest a delivery address and to work out delivery fees by distance.' },
    ],
    ['expo-notifications', { color: '#0A2480' }],
    // SDK 58 ships config plugins for these (expo install --fix asks for them).
    'expo-audio',
    'expo-status-bar',
    'expo-web-browser',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#06144E',
        dark: { backgroundColor: '#080d1c' },
        image: './assets/images/splash-icon.png',
        imageWidth: 128,
        resizeMode: 'contain',
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
}

export default config
