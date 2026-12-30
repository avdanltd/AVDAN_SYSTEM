import { useRouter } from 'expo-router'
import { SupportChatScreen, pickSupportPhoto } from '@avdan/mobile'

export default function SupportChatRoute() {
  const router = useRouter()
  return <SupportChatScreen onBack={() => router.back()} pickPhoto={pickSupportPhoto} />
}
