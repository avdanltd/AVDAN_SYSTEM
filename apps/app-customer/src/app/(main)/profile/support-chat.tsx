import { useRouter } from 'expo-router'
import { SupportChatScreen } from '@avdan/mobile'

export default function SupportChatRoute() {
  const router = useRouter()
  return <SupportChatScreen onBack={() => router.back()} />
}
