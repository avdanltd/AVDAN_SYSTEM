import { useEffect, useState } from 'react'
import { Modal, Pressable, ScrollView, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import * as Haptics from 'expo-haptics'
import { Blink, Btn, Icon, SquareBtn, StatusBanner, Txt, formatKobo, useDesign, useSession } from '@avdan/mobile'

import { useRoutineCheck, useRoutineCheckActions } from '../hooks/use-vendor'
import { useDailyCheckState } from '../hooks/use-daily-check-state'
import { CHECK_ITEMS } from '../lib/daily-check-items'

/**
 * "Keep your store ready": once a day, on the first visit, the vendor confirms eight things. The
 * server decides when it is due. It cannot be swiped away: closing it only tucks it into the
 * strip under the header (ticks kept), "Remind me later" snoozes it for 2 hours, and only the
 * confirm button tells the server the check is done. Mount ONCE, from the main layout.
 */
export function DailyCheck() {
  const { t } = useDesign()
  const router = useRouter()
  const insets = useSafeAreaInsets()
  const { data } = useRoutineCheck()
  const { confirm, snooze } = useRoutineCheckActions()
  const ticked = useDailyCheckState((s) => s.ticked)
  const minimised = useDailyCheckState((s) => s.minimised)
  const toggle = useDailyCheckState((s) => s.toggle)
  const setMinimised = useDailyCheckState((s) => s.setMinimised)
  const reset = useDailyCheckState((s) => s.reset)
  const hydrate = useDailyCheckState((s) => s.hydrate)
  const { user } = useSession()
  const userId = user?.id
  // Which "How to check?" examples are open.
  const [open, setOpen] = useState<string[]>([])
  // Ticks survive an app restart: load today's for this vendor as soon as the check mounts.
  useEffect(() => {
    if (userId) void hydrate(userId)
  }, [userId, hydrate])

  if (!data?.due || minimised) return null

  const total = CHECK_ITEMS.length
  const allTicked = CHECK_ITEMS.every((i) => ticked.includes(i.key))
  const go = (href: string) => {
    setMinimised(true)
    router.push(href as Href)
  }
  const slow = data.slow_orders
  // Only the first item still to do blinks, so the eye has one place to go.
  const nextKey = CHECK_ITEMS.find((i) => !ticked.includes(i.key))?.key
  const tick = (key: string) => {
    if (!ticked.includes(key)) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined)
    toggle(key)
  }
  const toggleExample = (key: string) => setOpen((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]))

  return (
    <Modal visible transparent animationType="slide" statusBarTranslucent onRequestClose={() => setMinimised(true)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,9,30,0.45)', justifyContent: 'flex-end' }}>
        <View
          accessibilityViewIsModal
          style={{ backgroundColor: t.bg, borderTopLeftRadius: 26, borderTopRightRadius: 26, maxHeight: '92%', paddingTop: 10, paddingBottom: insets.bottom + 12 }}
        >
          <View style={{ width: 38, height: 5, borderRadius: 12, backgroundColor: t.line, alignSelf: 'center', marginBottom: 10 }} />
          <ScrollView contentContainerStyle={{ paddingHorizontal: 18, gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Txt variant="caption" color="muted" bold>Daily routine</Txt>
                <Txt variant="section" accessibilityRole="header">Keep your store ready</Txt>
              </View>
              <View style={{ backgroundColor: t.faint, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 5 }}>
                <Txt bold style={{ color: t.blue, fontSize: 12 }} accessibilityLabel={`${ticked.length} of ${total} confirmed`}>{ticked.length}/{total}</Txt>
              </View>
              <SquareBtn icon="x" label="Minimise the daily check" onPress={() => setMinimised(true)} />
            </View>
            <Txt color="muted">Confirm everything is up to date before taking orders.</Txt>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {CHECK_ITEMS.map((i) => (
                <View key={i.key} style={{ flex: 1, height: 4, borderRadius: 4, backgroundColor: ticked.includes(i.key) ? t.primary : t.line }} />
              ))}
            </View>

            {slow.length > 0 ? (
              <StatusBanner
                tone="danger"
                title="Orders need attention first"
                text={`${slow.length} ${slow.length === 1 ? 'order has' : 'orders have'} waited over 30 minutes. Respond to paid orders within 30 minutes.`}
              />
            ) : null}
            {slow.map((o) => (
              <Pressable key={o.id} accessibilityRole="button" onPress={() => go(`/orders/${o.id}`)} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Txt variant="small" color="red">#{o.ref} · {formatKobo(o.total_kobo)} · waiting {o.minutes_waiting} min</Txt>
              </Pressable>
            ))}

            {CHECK_ITEMS.map((item) => {
              const on = ticked.includes(item.key)
              const next = item.key === nextKey
              const exampleOpen = open.includes(item.key)
              return (
                <View key={item.key} style={{ borderTopWidth: 1, borderTopColor: t.line, paddingVertical: 8 }}>
                  <Pressable
                    onPress={() => tick(item.key)}
                    accessibilityRole="checkbox"
                    accessibilityLabel={`${item.title}. ${item.text}`}
                    accessibilityState={{ checked: on }}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 13, minHeight: 60 }}
                  >
                    <Blink active={next && !on}>
                      <View style={{ width: 34, height: 34, borderRadius: 9, borderWidth: 3, borderColor: on ? t.green : t.muted, backgroundColor: on ? t.green : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                        {on ? <Icon name="check" size={22} color="#ffffff" strokeWidth={4} /> : null}
                      </View>
                    </Blink>
                    <View style={{ flex: 1 }}>
                      <Txt bold>{item.title}</Txt>
                      <Txt variant="caption" color="muted">{item.short}</Txt>
                      {next && ticked.length === 0 ? <Txt variant="caption" bold color="green">Tap this box when you have checked</Txt> : null}
                    </View>
                  </Pressable>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingLeft: 47 }}>
                    <Pressable
                      onPress={() => toggleExample(item.key)}
                      accessibilityRole="button"
                      accessibilityState={{ expanded: exampleOpen }}
                      accessibilityLabel={`How to check ${item.title}`}
                      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6 }}
                    >
                      <Icon name="help" size={18} color={t.blue} />
                      <Txt bold color="blue" style={{ fontSize: 13 }}>How to check?</Txt>
                    </Pressable>
                    <Pressable
                      onPress={() => go(item.links[0]!.href)}
                      accessibilityRole="button"
                      accessibilityLabel={item.action}
                      style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, backgroundColor: t.green }}
                    >
                      <Txt bold style={{ color: '#ffffff', fontSize: 14 }}>{item.action}</Txt>
                    </Pressable>
                  </View>
                  {exampleOpen ? (
                    <View style={{ marginLeft: 47, marginTop: 4, padding: 12, borderRadius: 12, backgroundColor: t.faint }}>
                      <Txt variant="small">{item.example}</Txt>
                    </View>
                  ) : null}
                </View>
              )
            })}
          </ScrollView>

          <View style={{ paddingHorizontal: 18, paddingTop: 12, gap: 8, borderTopWidth: 1, borderTopColor: t.line }}>
            <Btn
              label="I have confirmed all of the above"
              disabled={!allTicked}
              busy={confirm.isPending}
              busyLabel="Confirming…"
              onPress={() => confirm.mutate(CHECK_ITEMS.map((i) => i.key), { onSuccess: reset })}
            />
            <Btn label="Remind me later" variant="secondary" busy={snooze.isPending} busyLabel="Setting reminder…" onPress={() => snooze.mutate(undefined, { onSuccess: reset })} />
            <Txt variant="caption" color="muted" style={{ textAlign: 'center' }}>Remind me later shows this again in 2 hours.</Txt>
          </View>
        </View>
      </View>
    </Modal>
  )
}

/** "Daily check · 3 of 8": the strip that stands in for the sheet while it is minimised. */
export function DailyCheckStrip() {
  const { t } = useDesign()
  const { data } = useRoutineCheck()
  const ticked = useDailyCheckState((s) => s.ticked)
  const minimised = useDailyCheckState((s) => s.minimised)
  const setMinimised = useDailyCheckState((s) => s.setMinimised)
  if (!data?.due || !minimised) return null
  return (
    <Pressable
      onPress={() => setMinimised(false)}
      accessibilityRole="button"
      accessibilityLabel={`Daily check, ${ticked.length} of ${CHECK_ITEMS.length} confirmed. Open.`}
      style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, backgroundColor: t.warnbg }}
    >
      <Txt style={{ color: t.warn, fontSize: 13 }}>Daily check · {ticked.length} of {CHECK_ITEMS.length}</Txt>
      <Icon name="right" size={18} color={t.warn} />
    </Pressable>
  )
}

/** The Home card (handoff 032): "Daily store check · 0 of 8 completed · Continue check". */
export function DailyCheckCard() {
  const { t } = useDesign()
  const { data } = useRoutineCheck()
  const ticked = useDailyCheckState((s) => s.ticked)
  const setMinimised = useDailyCheckState((s) => s.setMinimised)
  if (!data?.due) return null
  return (
    <View style={{ borderRadius: 16, backgroundColor: t.faint, padding: 14, gap: 3 }}>
      <Txt bold style={{ color: t.blue, fontSize: 16 }}>Daily store check</Txt>
      <Txt variant="small" style={{ color: t.blue }}>{ticked.length} of {CHECK_ITEMS.length} completed</Txt>
      <Pressable
        onPress={() => setMinimised(false)}
        accessibilityRole="button"
        accessibilityLabel={`Continue the daily store check, ${ticked.length} of ${CHECK_ITEMS.length} completed`}
        style={{ minHeight: 44, justifyContent: 'center', marginTop: 4 }}
      >
        <Txt bold style={{ color: t.blue, fontSize: 14 }}>Continue check</Txt>
      </Pressable>
    </View>
  )
}
