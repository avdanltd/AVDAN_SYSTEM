import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon, Pill, Txt, useDesign, useSession } from '@avdan/mobile'

import type { VendorDetail } from '@/modules/vendor/types'
import { readinessItems } from '../lib/readiness'

/**
 * "Store readiness  4 of 7": a segmented bar and one row per requirement. Missing rows say
 * "Action needed" and open the exact form that fixes them. Shown on the pending/rejected gate,
 * and reusable on Home or Profile while a store is still incomplete.
 */
export function ReadinessChecklist({ vendor }: { vendor: VendorDetail }) {
  const { t } = useDesign()
  const router = useRouter()
  const { user } = useSession()
  const items = readinessItems(vendor, user?.phone)
  const done = items.filter((i) => i.done).length

  return (
    <View style={{ borderWidth: 1, borderColor: t.line, borderRadius: 18, padding: 15, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Txt variant="title" accessibilityRole="header">Store readiness</Txt>
        <Pill label={`${done} of ${items.length}`} tone="info" />
      </View>
      <View style={{ flexDirection: 'row', gap: 4 }} accessible accessibilityLabel={`${done} of ${items.length} steps complete`}>
        {items.map((i) => (
          <View key={i.key} style={{ flex: 1, height: 4, borderRadius: 4, backgroundColor: i.done ? t.primary : t.line }} />
        ))}
      </View>
      {items.map((i, idx) => (
        <View key={i.key}>
          {idx > 0 ? <View style={{ height: 1, backgroundColor: t.line }} /> : null}
          <Pressable
            disabled={i.done}
            accessibilityRole={i.done ? 'text' : 'button'}
            accessibilityLabel={i.done ? `${i.label}, complete` : `${i.label}, action needed. Open the form.`}
            onPress={() => router.push(i.href)}
            style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <View style={{ width: 34, height: 34, borderRadius: 11, backgroundColor: t.faint, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={i.done ? 'check' : 'info'} size={19} color={t.blue} />
            </View>
            <Txt bold style={{ flex: 1 }}>{i.label}</Txt>
            <Pill label={i.done ? 'Complete' : 'Action needed'} tone={i.done ? 'ok' : 'warn'} />
          </Pressable>
        </View>
      ))}
    </View>
  )
}
