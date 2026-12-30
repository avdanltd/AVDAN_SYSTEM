import { useRouter } from 'expo-router'
import { SupportChatScreen, pickSupportPhoto } from '@avdan/mobile'

/** Messages between this store and the AVDAN team: the shared live support chat. */
export function Messages() {
  const router = useRouter()
  return <SupportChatScreen onBack={() => router.back()} pickPhoto={pickSupportPhoto} />
}
