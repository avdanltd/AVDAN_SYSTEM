import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import NetInfo from '@react-native-community/netinfo'
import { AlertTriangle, Info, CircleCheck } from 'lucide-react-native'

import { useDesign } from './context'
import { Txt } from './text'
import { toneColors } from './tokens'

/** True while the device reports a network connection (assumed true until NetInfo answers). */
export function useNetworkStatus(): boolean {
  const [online, setOnline] = useState(true)
  useEffect(() => {
    const off = NetInfo.addEventListener((s) => setOnline(s.isConnected != null ? s.isConnected : true))
    return off
  }, [])
  return online
}

/** "14:05" for today, "12 Mar, 14:05" otherwise. Empty string when there was no success yet. */
export function formatLastUpdated(timestamp: number | null | undefined): string {
  if (!timestamp) return ''
  const d = new Date(timestamp)
  const time = d.toLocaleTimeString('en-NG', { hour: '2-digit', minute: '2-digit', hour12: false })
  return d.toDateString() === new Date().toDateString()
    ? time
    : `${d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' })}, ${time}`
}

type BannerTone = 'warn' | 'danger' | 'info' | 'ok'

interface StatusBannerProps {
  tone?: BannerTone
  title: string
  text?: string
  action?: string
  onAction?: () => void
  /** Rendered at the right edge (e.g. a sound toggle). */
  trailing?: React.ReactNode
  /** One-line version for screens that are not the dashboard. */
  compact?: boolean
  /** Replaces the default leading icon. */
  leading?: React.ReactNode
  onPress?: () => void
  accessibilityLabel?: string
  /** Side margins (16) and 12 above, for stacks that sit directly under a header. */
  inset?: boolean
}

/**
 * The handoff's alert card: tinted surface, bold title, one line of detail, an optional text
 * action. Used for offline / stale data, store closed, new-order and rejected-product alerts.
 */
export function StatusBanner({ tone = 'warn', title, text, action, onAction, trailing, compact, leading, onPress, accessibilityLabel, inset }: StatusBannerProps) {
  const { t } = useDesign()
  const c = tone === 'info' ? toneColors(t, 'info') : tone === 'ok' ? toneColors(t, 'ok') : tone === 'danger' ? toneColors(t, 'danger') : toneColors(t, 'warn')
  const icon =
    leading ??
    (tone === 'info' ? <Info size={20} color={c.fg} /> : tone === 'ok' ? <CircleCheck size={20} color={c.fg} /> : <AlertTriangle size={20} color={c.fg} />)
  const body = (
    <>
      <View style={styles.icon}>{icon}</View>
      <View style={styles.body}>
        <Txt bold style={{ color: c.fg, fontSize: compact ? 14 : 15, lineHeight: 20 }}>{title}</Txt>
        {text && !compact ? <Txt variant="small" style={{ color: c.fg }}>{text}</Txt> : null}
        {action && onAction && !compact ? (
          <Pressable accessibilityRole="button" accessibilityLabel={action} onPress={onAction} hitSlop={8} style={styles.action}>
            <Txt bold style={{ color: c.fg, fontSize: 14 }}>{action}</Txt>
          </Pressable>
        ) : null}
      </View>
      {trailing}
    </>
  )
  const style = [styles.card, { backgroundColor: c.bg, paddingVertical: compact ? 10 : 14 }, inset && styles.inset]
  if (onPress) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel ?? title} onPress={onPress} style={style}>
        {body}
      </Pressable>
    )
  }
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={style}>
      {body}
    </View>
  )
}

interface NetworkBannerProps {
  /** `dataUpdatedAt` of the screen's main query: the last time data really arrived. */
  lastSuccessAt?: number | null
  /** True while a refetch is running. */
  refreshing?: boolean
  /** True when the screen's main query is in error (so stale data is on screen). */
  failed?: boolean
  onRetry: () => void
  /** Side margins and top space, for use directly under a header. */
  inset?: boolean
}

/**
 * Tells the truth about saved data. Offline: "Showing saved data from 14:05. Changes need a
 * connection." Online but the last refresh failed: same, with Retry. Refreshing: "Refreshing…".
 * Renders nothing when everything is current, so a screen can mount it unconditionally.
 */
export function NetworkBanner({ lastSuccessAt, refreshing, failed, onRetry, inset }: NetworkBannerProps) {
  const online = useNetworkStatus()
  const since = formatLastUpdated(lastSuccessAt)
  if (!online) {
    return (
      <StatusBanner
        title="You’re offline"
        text={since ? `Showing saved data from ${since}. Changes need a connection.` : 'Showing saved data. Changes need a connection.'}
        action="Retry"
        onAction={onRetry}
        inset={inset}
      />
    )
  }
  if (refreshing && lastSuccessAt) {
    return <StatusBanner title="Refreshing…" text="Showing the most recent saved data." action="Retry" onAction={onRetry} inset={inset} />
  }
  if (failed && lastSuccessAt) {
    return (
      <StatusBanner
        title="Couldn’t refresh"
        text={since ? `Showing data from ${since}.` : 'Showing saved data.'}
        action="Retry"
        onAction={onRetry}
        inset={inset}
      />
    )
  }
  return null
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 14, borderRadius: 16 },
  inset: { marginHorizontal: 16, marginTop: 12 },
  icon: { paddingTop: 1 },
  body: { flex: 1, gap: 2 },
  action: { minHeight: 36, justifyContent: 'center', alignSelf: 'flex-start' },
})
