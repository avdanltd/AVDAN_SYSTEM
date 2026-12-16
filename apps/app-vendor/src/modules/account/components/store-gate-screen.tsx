import { useState } from 'react'
import { Linking, ScrollView, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AvdanStackedLogo, Btn, EmptyBlock, LinkBtn, Notice, ShimmerBlock, StatusBanner, useDesign, type IconName } from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

import type { VendorDetail } from '@/modules/vendor/types'
import { useAdminNote } from '../hooks/use-admin-note'
import { ReadinessChecklist } from './readiness-checklist'
import { SignOutSheet } from './sign-out-sheet'

const SUPPORT = `mailto:${CONTACT_EMAILS.business}`

function Shell({ children }: { children: React.ReactNode }) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24, paddingHorizontal: 18, gap: 14, flexGrow: 1 }}
      >
        <View style={{ alignItems: 'center' }}>
          <AvdanStackedLogo placement="header" />
        </View>
        {children}
      </ScrollView>
      {/* Keeps scrolled content from running under the status bar icons. */}
      <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top, backgroundColor: t.bg }} />
    </View>
  )
}

/**
 * Pending and rejected stores. They may use Profile (store details, payout), Messages and
 * Notifications only; every other screen shows this. Rejected shows AVDAN's own note (the latest
 * staff message) as the reason, and the readiness list shows what is still missing.
 */
export function StoreGateScreen({ status, vendor, onRefresh, refreshing }: { status: 'pending' | 'rejected'; vendor: VendorDetail; onRefresh: () => void; refreshing: boolean }) {
  const router = useRouter()
  const [signOut, setSignOut] = useState(false)
  const rejected = status === 'rejected'
  const note = useAdminNote(rejected)
  const icon: IconName = rejected ? 'info' : 'clock'

  return (
    <Shell>
      <EmptyBlock
        icon={icon}
        title={rejected ? 'Application not approved' : 'Application under review'}
        text={
          rejected
            ? 'Your application was not approved. Review the reason below, correct your store details and contact support.'
            : 'AVDAN is reviewing your application. We’ll let you know once your store is approved.'
        }
      />
      {rejected ? (
        note.isPending ? (
          <ShimmerBlock height={64} radius={14} />
        ) : (
          <Notice tone="danger" icon="info">
            {`Reason from AVDAN: ${note.data ?? 'no note was left. Open messages to ask what needs to change.'}`}
          </Notice>
        )
      ) : null}
      <Btn label="Check status" busy={refreshing} busyLabel="Checking…" onPress={onRefresh} />
      <Btn label="Open messages" variant="secondary" onPress={() => router.push('/profile/messages')} />
      <Btn label="Store details" variant="secondary" onPress={() => router.push('/profile')} />
      {rejected ? <Btn label="Contact support" variant="secondary" onPress={() => void Linking.openURL(SUPPORT)} /> : null}
      <ReadinessChecklist vendor={vendor} />
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Sign out" tone="red" onPress={() => setSignOut(true)} />
      </View>
      <SignOutSheet visible={signOut} onClose={() => setSignOut(false)} />
    </Shell>
  )
}

/**
 * Suspended stores (handoff screen 056): a standalone notice with Contact support and Sign out.
 * Everything stays readable, so "View account (read-only)" continues into the app, where writes
 * are blocked (see `blockWritesWhenSuspended`) and the suspended banner stays under the header.
 */
export function SuspendedScreen({ onContinue }: { onContinue: () => void }) {
  const [signOut, setSignOut] = useState(false)
  return (
    <Shell>
      <EmptyBlock
        icon="lock"
        title="Store suspended"
        text="Your store is not accepting orders. Account information remains read-only."
      />
      <StatusBanner
        tone="warn"
        title="Read-only access"
        text="You can view account and order information. Changes are disabled."
      />
      <Btn label="Contact support" onPress={() => void Linking.openURL(SUPPORT)} />
      <Btn label="View account (read-only)" variant="secondary" onPress={onContinue} />
      <Btn label="Sign out" variant="secondary" onPress={() => setSignOut(true)} />
      <SignOutSheet visible={signOut} onClose={() => setSignOut(false)} />
    </Shell>
  )
}

/** A rider, customer or staff sign-in: there is no store to load, and retrying won't find one. */
export function WrongAccountScreen() {
  const [signOut, setSignOut] = useState(false)
  return (
    <Shell>
      <EmptyBlock
        icon="lock"
        title="This isn’t a vendor account"
        text="This app is for AVDAN stores. Sign out, then sign in with your store’s email, or use the AVDAN app made for this account."
        tone="danger"
      />
      <Btn label="Sign out" onPress={() => setSignOut(true)} />
      <SignOutSheet visible={signOut} onClose={() => setSignOut(false)} />
    </Shell>
  )
}

/** The store could not be loaded. Never assumes the store may sell. */
export function StoreGateError({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const [signOut, setSignOut] = useState(false)
  return (
    <Shell>
      <EmptyBlock icon="offline" title="Couldn’t load your store" text="Check your connection and try again." tone="danger" />
      <Btn label="Try again" busy={retrying} busyLabel="Loading…" onPress={onRetry} />
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Sign out" tone="red" onPress={() => setSignOut(true)} />
      </View>
      <SignOutSheet visible={signOut} onClose={() => setSignOut(false)} />
    </Shell>
  )
}

/** Shown while the first store response is on its way, before any selling control mounts. */
export function StoreGateLoading() {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Loading your store" style={{ flex: 1, backgroundColor: t.bg, paddingTop: insets.top + 24, paddingHorizontal: 18, gap: 14, alignItems: 'center' }}>
      <AvdanStackedLogo placement="header" />
      <View style={{ width: '100%', gap: 12, marginTop: 24 }}>
        <ShimmerBlock height={28} width="60%" />
        <ShimmerBlock height={90} />
        <ShimmerBlock height={90} />
      </View>
    </View>
  )
}
