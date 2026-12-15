import type { ReactNode } from 'react'
import { View } from 'react-native'
import { useRouter } from 'expo-router'
import { BigTitle, EmptyBlock, LinkBtn, useDesign, useSession, type IconName } from '@avdan/mobile'

interface AccountGateProps {
  /** The tab's large title, kept above the prompt as in the design. */
  heading: string
  icon: IconName
  title: string
  text: string
  children: ReactNode
}

/**
 * Orders and Profile are account pages. A guest sees the designed sign-in prompt, never an error
 * and never an automatic redirect: they tapped a real tab on purpose, so the prompt says why.
 */
export function AccountGate({ heading, icon, title, text, children }: AccountGateProps) {
  const { isAuthenticated } = useSession()
  const { t } = useDesign()
  const router = useRouter()

  if (isAuthenticated) return <>{children}</>

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <BigTitle title={heading} />
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 18, paddingBottom: 60 }}>
        <EmptyBlock icon={icon} title={title} text={text} action="Sign in" onAction={() => router.push('/login')} />
        <View style={{ alignItems: 'center' }}>
          <LinkBtn label="Create an account" onPress={() => router.push('/register')} size={15} />
        </View>
      </View>
    </View>
  )
}
