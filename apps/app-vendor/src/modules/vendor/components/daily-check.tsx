import { useState } from 'react'
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AlertTriangle, Check, ClipboardCheck } from 'lucide-react-native'
import { Button, Card, fonts, formatKobo, radius, spacing, useTheme } from '@avdan/mobile'

import { useRoutineCheck, useRoutineCheckActions } from '../hooks/use-vendor'
import { CHECK_ITEMS } from '../lib/daily-check-items'

/**
 * Once a day, on the first visit, the vendor confirms eight things before carrying on. Opening
 * one of the pages tucks the check into a button, with the ticks kept, so it is not in the way
 * on every screen. The server decides when it is due.
 */
export function DailyCheck() {
  const { colors } = useTheme()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { data } = useRoutineCheck()
  const { confirm, snooze } = useRoutineCheckActions()
  const [ticked, setTicked] = useState<string[]>([])
  const [minimised, setMinimised] = useState(false)

  if (!data?.due) return null

  const allTicked = CHECK_ITEMS.every((i) => ticked.includes(i.key))
  const finish = () => {
    setTicked([])
    setMinimised(false)
  }
  const go = (href: string) => {
    setMinimised(true)
    router.push(href as Href)
  }

  if (minimised) {
    return (
      <View style={[styles.floating, { bottom: insets.bottom + 70 }]} pointerEvents="box-none">
        <Button
          label={`Daily check · ${ticked.length} of ${CHECK_ITEMS.length}`}
          icon={<ClipboardCheck size={16} color={colors.primaryForeground} />}
          onPress={() => setMinimised(false)}
          fullWidth={false}
        />
      </View>
    )
  }

  return (
    <Modal visible animationType="slide" onRequestClose={() => {}}>
      <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top + spacing.md }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.title, { color: colors.foreground }]}>Daily Vendor Routine Check</Text>
          <Text style={[styles.body, { color: colors.mutedForeground }]}>
            Please confirm the following before you continue today:
          </Text>

          {data.slow_orders.length > 0 ? (
            <Card style={[styles.alert, { backgroundColor: colors.destructiveMuted, borderColor: colors.destructive }]}>
              <View style={styles.row}>
                <AlertTriangle size={16} color={colors.destructive} />
                <Text style={[styles.strong, { color: colors.destructive }]}>
                  {data.slow_orders.length} order{data.slow_orders.length === 1 ? '' : 's'} waiting over 30 minutes
                </Text>
              </View>
              {data.slow_orders.map((o) => (
                <Pressable key={o.id} onPress={() => go(`/orders/${o.id}`)}>
                  <Text style={[styles.body, { color: colors.destructive }]}>
                    #{o.ref} · {formatKobo(o.total_kobo)} · waiting {o.minutes_waiting} min
                  </Text>
                </Pressable>
              ))}
            </Card>
          ) : null}

          {CHECK_ITEMS.map((item, i) => {
            const on = ticked.includes(item.key)
            return (
              <View key={item.key} style={styles.item}>
                <Pressable
                  onPress={() => setTicked(on ? ticked.filter((k) => k !== item.key) : [...ticked, item.key])}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={styles.itemMain}
                >
                  <View
                    style={[
                      styles.box,
                      { borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : 'transparent' },
                    ]}
                  >
                    {on ? <Check size={14} color={colors.primaryForeground} /> : null}
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.strong, { color: colors.foreground }]}>
                      {i + 1}. {item.title}
                    </Text>
                    <Text style={[styles.body, { color: colors.mutedForeground }]}>{item.text}</Text>
                  </View>
                </Pressable>
                <View style={styles.links}>
                  {item.links.map((l) => (
                    <Button key={l.href} label={l.label} variant="outline" size="sm" fullWidth={false} onPress={() => go(l.href)} />
                  ))}
                </View>
              </View>
            )
          })}
        </ScrollView>

        <View style={[styles.footer, { borderTopColor: colors.border, paddingBottom: insets.bottom + spacing.md }]}>
          <Button
            label="✓ I have confirmed all above"
            disabled={!allTicked}
            loading={confirm.isPending}
            onPress={() => confirm.mutate(CHECK_ITEMS.map((i) => i.key), { onSuccess: finish })}
          />
          <Button
            label="Remind me later"
            variant="outline"
            loading={snooze.isPending}
            onPress={() => snooze.mutate(undefined, { onSuccess: finish })}
          />
          <Text style={[styles.note, { color: colors.subtleForeground }]}>Remind me later shows this again in 2 hours.</Text>
        </View>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { fontFamily: fonts.display, fontSize: 22 },
  body: { fontFamily: fonts.sans, fontSize: 13.5, lineHeight: 19 },
  strong: { fontFamily: fonts.sansSemiBold, fontSize: 14.5 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  alert: { gap: spacing.xs, borderWidth: 1 },
  item: { gap: spacing.sm },
  itemMain: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  box: { width: 22, height: 22, borderRadius: radius.sm, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  links: { flexDirection: 'row', gap: spacing.sm, paddingLeft: 22 + spacing.md },
  footer: { padding: spacing.lg, gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth },
  note: { fontFamily: fonts.sans, fontSize: 12, textAlign: 'center' },
  floating: { position: 'absolute', right: spacing.lg, zIndex: 50 },
})
