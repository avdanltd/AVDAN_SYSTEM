import { Linking, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import * as Notifications from 'expo-notifications'
import { useQuery } from '@tanstack/react-query'
import { Btn, MenuRow, Notice, PUSH_AVAILABLE, Toolbar, Txt, useDesign } from '@avdan/mobile'

const EDGE = 18

/**
 * What AVDAN sends and whether this phone lets it through. There is no per-category preference on
 * the server, so nothing here pretends to be a switch: the phone's own permission decides whether
 * alerts appear, and that is changed in the phone's settings.
 */
export function NotificationSettings() {
  const { t } = useDesign()
  const router = useRouter()
  const permission = useQuery({
    queryKey: ['push-permission'],
    enabled: PUSH_AVAILABLE,
    queryFn: async () => (await Notifications.getPermissionsAsync()).granted,
  })

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Notifications" onBack={() => router.back()} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <Txt color="muted">AVDAN tells you when your order changes, when your rider is close and when something needs your attention.</Txt>
        <View>
          <MenuRow icon="truck" label="Order and delivery updates" trailing={<Txt variant="small" color="muted">Always on</Txt>} />
          <MenuRow icon="card" label="Payment and refund updates" trailing={<Txt variant="small" color="muted">Always on</Txt>} />
        </View>
        {!PUSH_AVAILABLE ? (
          <Notice>Phone alerts are not available in this build. Updates still appear in your notifications list.</Notice>
        ) : permission.data === false ? (
          <Notice tone="warn">Alerts are switched off for AVDAN on this phone. Turn them on in your phone settings to hear about deliveries.</Notice>
        ) : permission.data === true ? (
          <Notice tone="ok" icon="check">Alerts are on for this phone. You can change this in your phone settings.</Notice>
        ) : (
          <Notice>You can also change alert permissions in your phone settings.</Notice>
        )}
        <Btn label="Open phone settings" variant="secondary" onPress={() => void Linking.openSettings()} />
        <Btn label="View notifications" variant="secondary" onPress={() => router.replace('/profile/notifications')} />
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 8, paddingBottom: 30, gap: 16 },
})
