import { useEffect, useRef } from 'react'
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native'
import { useAudioPlayer } from 'expo-audio'
import * as Haptics from 'expo-haptics'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { ChevronRight, PackageX } from 'lucide-react-native'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'

// A soft falling two-note, deliberately unlike the rising new-order chime.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const NOTICE = require('../../assets/notice.wav')

/**
 * Amber card for something that needs fixing (a rejected product). It differs from the red,
 * blinking, repeating new-order bar in colour, shape and sound, and chimes only once each time
 * the count goes up. Nothing renders when `count` is 0.
 */
export function ProblemBanner({
  count,
  title,
  message,
  onPress,
  clearOfStatusBar = true,
}: {
  count: number
  title: string
  message: string
  onPress: () => void
  /** False when another banner above already clears the status bar. */
  clearOfStatusBar?: boolean
}) {
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const player = useAudioPlayer(NOTICE)
  const heard = useRef(0)

  useEffect(() => {
    const isNew = count > heard.current
    heard.current = count
    if (!isNew || AppState.currentState !== 'active') return
    try {
      void player.seekTo(0)
      player.play()
    } catch {
      /* audio unavailable: the banner still shows */
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined)
  }, [count, player])

  if (count <= 0) return null

  return (
    <View style={{ marginTop: (clearOfStatusBar ? insets.top : 0) + spacing.sm, marginHorizontal: spacing.md }}>
      <Pressable
        onPress={onPress}
        accessibilityRole="alert"
        accessibilityLabel={`${title}. ${message}`}
        style={[styles.card, { backgroundColor: colors.warningMuted, borderColor: colors.warning }]}
      >
        <PackageX size={22} color={colors.warning} />
        <View style={styles.body}>
          <Text style={[styles.title, { color: colors.foreground }]}>{title.toUpperCase()}</Text>
          <Text style={[styles.message, { color: colors.mutedForeground }]}>{message}</Text>
        </View>
        <ChevronRight size={20} color={colors.foreground} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 2 },
  body: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.sansSemiBold, fontSize: 13.5, letterSpacing: 0.4 },
  message: { fontFamily: fonts.sans, fontSize: 12.5, lineHeight: 17 },
})
