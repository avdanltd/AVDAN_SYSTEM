import { designFont } from './tokens'

/**
 * DM Sans 400/700 plus the Noto Sans naira subset (DM Sans has no ₦ glyph). Pass this map to
 * `useFonts` from expo-font in the app's root layout; the keys match `designFont`.
 */
export const designFontAssets = {
  [designFont.regular]: require('../../assets/avdan-design/DMSans-Regular.ttf'),
  [designFont.bold]: require('../../assets/avdan-design/DMSans-Bold.ttf'),
  [designFont.naira]: require('../../assets/avdan-design/Naira400.ttf'),
  [designFont.nairaBold]: require('../../assets/avdan-design/Naira700.ttf'),
} as const
