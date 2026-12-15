import { Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { Btn, MenuRow, Toolbar, Txt, useDesign } from '@avdan/mobile'

import { SITE_URL, SUPPORT_MAILTO } from '../lib/links'
import { CONTACT_EMAILS } from '@avdan/types'

const EDGE = 18

export function ProfileHelp() {
  const { t } = useDesign()
  const router = useRouter()
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Help centre" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Txt variant="section">How can we help?</Txt>
        <View>
          <MenuRow icon="box" label="Find my orders" onPress={() => router.navigate('/orders')} />
          <MenuRow icon="truck" label="Track a delivery" onPress={() => router.navigate('/orders')} />
          <MenuRow icon="card" label="Check a payment" onPress={() => router.navigate('/orders')} />
          <MenuRow icon="store" label="Sell on AVDAN" onPress={() => router.push('/profile/selling' as Href)} />
          <MenuRow icon="book" label="Terms of service" onPress={() => void Linking.openURL(`${SITE_URL}/terms`)} />
          <MenuRow icon="shield" label="Privacy policy" onPress={() => void Linking.openURL(`${SITE_URL}/privacy`)} />
          <MenuRow icon="mail" label="Contact support" onPress={() => void Linking.openURL(SUPPORT_MAILTO)} />
        </View>
        <Txt color="muted">Write to the AVDAN team at {CONTACT_EMAILS.customer} and we’ll get back to you.</Txt>
        <Btn label="Email support" variant="secondary" icon="mail" onPress={() => void Linking.openURL(SUPPORT_MAILTO)} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 8, paddingBottom: 30, gap: 16 },
})
