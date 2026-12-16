import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { Txt } from '@avdan/mobile'

const NAVY = '#102c70'

interface StatusToggleProps {
  isOnline: boolean
  onToggle: (next: boolean) => void
  isPending?: boolean
}

/** The white switch row inside the navy availability card (the same in both themes). */
export function StatusToggle({ isOnline, onToggle, isPending }: StatusToggleProps) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: isOnline, disabled: !!isPending, busy: !!isPending }}
      accessibilityLabel={isPending ? 'Updating availability' : isOnline ? 'Go offline' : 'Go online'}
      disabled={isPending}
      onPress={() => onToggle(!isOnline)}
      style={[styles.row, { opacity: isPending ? 0.6 : 1 }]}
    >
      <Txt bold style={{ flex: 1, color: NAVY, fontSize: 14 }}>
        {isPending ? 'Updating availability…' : isOnline ? 'Go offline' : 'Go online'}
      </Txt>
      {isPending ? (
        <ActivityIndicator color={NAVY} />
      ) : (
        <View style={[styles.track, { backgroundColor: isOnline ? '#08714e' : '#dfe5ef', alignItems: isOnline ? 'flex-end' : 'flex-start' }]}>
          <View style={styles.knob} />
        </View>
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 54, borderRadius: 12, backgroundColor: '#ffffff', paddingLeft: 14, paddingRight: 10, gap: 10 },
  track: { width: 48, height: 28, borderRadius: 14, padding: 3, justifyContent: 'center' },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: '#ffffff', elevation: 2, shadowColor: '#000000', shadowOpacity: 0.2, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
})
