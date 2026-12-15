import { Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Btn, EmptyBlock, Toolbar, Txt, useDesign } from '@avdan/mobile'

import { SELL_URL, SELLER_MAILTO } from '../lib/links'

const EDGE = 18

export function ProfileSelling() {
  const { t } = useDesign()
  const router = useRouter()
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Sell on AVDAN" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <EmptyBlock icon="store" title="Bring your store to AVDAN" text="Start with your business details and the products you want to sell." />
        <Txt color="muted" style={{ textAlign: 'center' }}>Seller accounts are set up on the AVDAN vendor site.</Txt>
        <Btn label="Start selling" iconRight="arrow" onPress={() => void Linking.openURL(SELL_URL)} />
        <Btn label="Get seller support" variant="secondary" icon="mail" onPress={() => void Linking.openURL(SELLER_MAILTO)} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 8, paddingBottom: 30, gap: 14 },
})
