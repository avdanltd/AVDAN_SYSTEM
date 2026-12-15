import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { Btn, LinkBtn, Sheet, Txt } from '@avdan/mobile'

import { useAuthIntent } from '../store/auth-intent.store'

/** One sheet for every "sign in to ..." prompt. Mounted once in the root layout. */
export function GuestSheetHost() {
  const router = useRouter()
  const prompt = useAuthIntent((s) => s.prompt)
  const dismiss = useAuthIntent((s) => s.dismiss)
  const clear = useAuthIntent((s) => s.clear)
  return (
    <Sheet visible={!!prompt} title={prompt?.title ?? ''} onClose={clear}>
      <Txt color="muted">{prompt?.text}</Txt>
      <View style={{ gap: 12 }}>
        <Btn
          label="Sign in"
          onPress={() => {
            dismiss()
            router.push('/login')
          }}
        />
        <Btn
          label="Create account"
          variant="secondary"
          onPress={() => {
            dismiss()
            router.push('/register')
          }}
        />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Keep browsing" onPress={clear} />
        </View>
      </View>
    </Sheet>
  )
}
