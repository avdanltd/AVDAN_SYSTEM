import { useRouter } from 'expo-router'
import * as ImagePicker from 'expo-image-picker'
import { SupportChatScreen, type PickedPhoto } from '@avdan/mobile'

async function pickPhoto(): Promise<PickedPhoto | null> {
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync()
  if (!permission.granted) return null
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 })
  const asset = result.canceled ? undefined : result.assets[0]
  if (!asset?.fileSize) return null
  return { uri: asset.uri, fileSize: asset.fileSize, mimeType: asset.mimeType }
}

/** Messages between this store and the AVDAN team: the shared live support chat. */
export function Messages() {
  const router = useRouter()
  return <SupportChatScreen onBack={() => router.back()} pickPhoto={pickPhoto} />
}
