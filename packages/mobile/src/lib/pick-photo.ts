import * as ImagePicker from 'expo-image-picker'

import type { PickedPhoto } from '../components/support-chat'

/** Ask for photo access, let the person choose one image, and return it ready to upload. */
export async function pickSupportPhoto(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permission.granted) return null
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset?.fileSize) return null
  return { uri: asset.uri, fileSize: asset.fileSize, mimeType: asset.mimeType }
}
