import { useRef, type ComponentRef } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'

import { useDesign } from '../design/context'
import { Txt } from '../design/text'

interface Props {
  value: string
  onChange: (digits: string) => void
  /** Red boxes: the code was refused. */
  invalid?: boolean
  length?: number
  autoFocus?: boolean
  onSubmit?: () => void
}

/**
 * Six boxes over one hidden input, so the OS can autofill an emailed code (`oneTimeCode`) and a
 * pasted code lands in full. Only digits are kept.
 */
export function CodeInput({ value, onChange, invalid, length = 6, autoFocus, onSubmit }: Props) {
  const { t } = useDesign()
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  return (
    <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.row}>
      {Array.from({ length }, (_, i) => {
        const current = i === value.length && value.length < length
        return (
          <View
            key={i}
            style={[styles.box, { backgroundColor: t.soft, borderColor: invalid ? t.red : current ? t.primary : t.line, borderWidth: current ? 2 : 1 }]}
          >
            <Txt bold style={{ fontSize: 22, lineHeight: 28 }}>{value[i] ?? ''}</Txt>
          </View>
        )
      })}
      <TextInput
        ref={input}
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={length}
        autoFocus={autoFocus}
        accessibilityLabel={`${length}-digit code`}
        caretHidden
        style={styles.hidden}
        onSubmitEditing={onSubmit}
      />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 7 },
  box: { flex: 1, height: 52, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  hidden: { position: 'absolute', opacity: 0, width: '100%', height: '100%' },
})
