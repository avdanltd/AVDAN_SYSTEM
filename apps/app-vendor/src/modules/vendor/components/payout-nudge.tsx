import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon, Txt, useDesign } from '@avdan/mobile'

import { useVendorProfile } from '../hooks/use-vendor'
import { usePayoutNudgeDismissal } from '../hooks/use-payout-nudge-dismissal'

/**
 * "Add your payout account": amber card for a store with no verified bank account. Opening it
 * goes to the payout form; the X hides it for 24 hours (persisted), never disables anything. It
 * disappears for good once an account is linked. In-flow: place it where it should read, the
 * header shows it on Home by default.
 */
export function PayoutNudge({ inset = false }: { inset?: boolean }) {
  const router = useRouter()
  const { t } = useDesign()
  const { data: vendor } = useVendorProfile()
  const { isSnoozed, hydrated, dismiss } = usePayoutNudgeDismissal()

  if (!hydrated || !vendor || vendor.has_payout_account || isSnoozed) return null

  return (
    <View style={[{ flexDirection: 'row', alignItems: 'flex-start', borderRadius: 16, backgroundColor: t.warnbg }, inset && { marginHorizontal: 16, marginTop: 12 }]}>
      <Pressable
        onPress={() => router.push('/profile/payout')}
        accessibilityRole="button"
        accessibilityLabel="Add your payout account. Connect a verified bank account to withdraw available earnings."
        style={{ flex: 1, padding: 14, gap: 3 }}
      >
        <Txt bold style={{ color: t.warn }}>Add your payout account</Txt>
        <Txt variant="small" style={{ color: t.warn }}>
          Connect a verified bank account to withdraw available earnings.
        </Txt>
        <Txt bold style={{ color: t.warn, fontSize: 14, marginTop: 6 }}>Set up now</Txt>
      </Pressable>
      <Pressable
        onPress={dismiss}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Dismiss for 24 hours"
        style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icon name="x" size={18} color={t.warn} />
      </Pressable>
    </View>
  )
}
