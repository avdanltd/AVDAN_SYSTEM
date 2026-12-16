import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { Bubble, Btn, Txt, useDesign } from '@avdan/mobile'

import { useMyBusiness } from '../hooks/use-vendor'

const KEY = 'avdan_vendor_branch_prompt_dismissed'

/** One-time nudge on the dashboard: "Is this store a branch of another business?". Gone once the
 * store is linked, has a request waiting, or the vendor says it is independent (kept on this device). */
export function BranchPrompt() {
  const { t } = useDesign()
  const router = useRouter()
  const { data } = useMyBusiness()
  const [dismissed, setDismissed] = useState(true) // hidden until storage has been read

  useEffect(() => {
    SecureStore.getItemAsync(KEY)
      .then((v) => setDismissed(v === '1'))
      .catch(() => setDismissed(false))
  }, [])

  if (!data || dismissed || data.business || data.request?.status === 'pending') return null

  const dismiss = () => {
    setDismissed(true)
    SecureStore.setItemAsync(KEY, '1').catch(() => {})
  }

  return (
    <View style={[styles.card, { backgroundColor: t.faint, borderColor: t.line }]}>
      <View style={styles.head}>
        <Bubble icon="store" tone="bg" />
        <Txt variant="title" style={{ flex: 1, fontSize: 16, lineHeight: 21 }}>Is this store a branch of another business?</Txt>
      </View>
      <Txt variant="small" color="muted">
        If your business has other stores on AVDAN, link them so customers see one brand with all its branches.
      </Txt>
      <Btn label="Yes, link my branches" small onPress={() => router.push('/profile/branches')} />
      <Btn label="No, we’re independent" small variant="secondary" onPress={dismiss} />
    </View>
  )
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 17, padding: 14, gap: 11 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
})
