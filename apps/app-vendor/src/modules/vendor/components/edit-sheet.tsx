import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { SquareBtn, Txt, useDesign } from '@avdan/mobile'

/**
 * Bottom sheet for sheets that contain text fields. The shared `Sheet` does not lift itself above
 * the keyboard; this one does, so the Save button stays reachable while typing.
 */
export function EditSheet({
  visible,
  title,
  onClose,
  children,
}: {
  visible: boolean
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close" style={styles.scrim} onPress={onClose} />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: 13 + insets.bottom }]}
        >
          <View style={[styles.handle, { backgroundColor: t.line }]} />
          <View style={styles.head}>
            <Txt variant="section" accessibilityRole="header" style={styles.flex}>{title}</Txt>
            <SquareBtn icon="x" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  flex: { flex: 1 },
  scrim: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,9,30,0.45)' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingHorizontal: 18, maxHeight: '88%' },
  handle: { width: 38, height: 5, borderRadius: 12, alignSelf: 'center', marginBottom: 5 },
  head: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  body: { gap: 16, paddingBottom: 4 },
})
