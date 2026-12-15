import { useEffect, useState } from 'react'
import { View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import * as SecureStore from 'expo-secure-store'
import { Btn, Icon, LinkBtn, Sheet, Txt, useDesign } from '@avdan/mobile'

import { usePendingReviews } from '../hooks/use-shop'

const SNOOZE_KEY = 'avdan_review_snooze'
const SNOOZE_MS = 24 * 60 * 60 * 1000 // "Maybe later" -> ask again tomorrow

type Snoozes = Record<string, number>

async function readSnoozes(): Promise<Snoozes> {
  try {
    return JSON.parse((await SecureStore.getItemAsync(SNOOZE_KEY)) ?? '{}') as Snoozes
  } catch {
    return {}
  }
}

/**
 * Once an order is delivered (the delivery-code pop-up is gone), asks the customer to review the
 * experience. "Write a review" opens the order's review screen; "Maybe later" hides it for a day.
 * Once reviewed, the API stops listing the order.
 */
export function ReviewPromptPopup() {
  const { t } = useDesign()
  const router = useRouter()
  const { data } = usePendingReviews()
  const [snoozes, setSnoozes] = useState<Snoozes | null>(null)
  // Clock for "is this snooze over?", read once and refreshed on each snooze, never during render.
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    void readSnoozes().then(setSnoozes)
  }, [])

  if (snoozes === null) return null // wait until we know what was snoozed, so nothing flashes
  const next = (data ?? []).find((p) => (snoozes[p.order_id] ?? 0) < now)
  if (!next) return null

  const snooze = (orderId: string) => {
    const at = Date.now()
    const updated = { ...snoozes, [orderId]: at + SNOOZE_MS }
    setSnoozes(updated)
    setNow(at)
    SecureStore.setItemAsync(SNOOZE_KEY, JSON.stringify(updated)).catch(() => undefined)
  }

  return (
    <Sheet visible title="How was your order?" onClose={() => snooze(next.order_id)}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <View style={{ width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center', backgroundColor: t.faint }}>
          <Icon name="star" size={24} color={t.blue} />
        </View>
        <Txt bold style={{ textAlign: 'center' }}>Your order has been delivered</Txt>
        <Txt color="muted" style={{ textAlign: 'center' }}>
          Review this experience{next.vendor_name ? ` with ${next.vendor_name}` : ''}. It helps us serve you better.
        </Txt>
      </View>
      <Btn
        label="Write a review"
        onPress={() => {
          snooze(next.order_id)
          router.push(`/orders/${next.order_id}/review` as Href)
        }}
      />
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Maybe later" size={15} onPress={() => snooze(next.order_id)} />
      </View>
    </Sheet>
  )
}
