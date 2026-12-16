import { useRef, useState, type ComponentRef } from 'react'
import { Pressable, StyleSheet, TextInput, View } from 'react-native'
import { Icon, Txt, useDesign } from '@avdan/mobile'

export const CODE_LENGTH = 4

interface Props {
  value: string
  onChange: (code: string) => void
  /** The server's answer to the last attempt. */
  error: string | null
  /** The server has stopped accepting codes for this order. */
  locked: boolean
  disabled?: boolean
}

/** The customer's four-digit code. One real input (so paste works) drawn as four boxes. */
export function DeliveryCode({ value, onChange, error, locked, disabled }: Props) {
  const { t } = useDesign()
  const input = useRef<ComponentRef<typeof TextInput>>(null)
  const [focused, setFocused] = useState(false)

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.head}>
        <View style={[styles.tile, { backgroundColor: t.faint }]}><Icon name="lock" size={20} color={t.blue} /></View>
        <View style={{ flex: 1 }}>
          <Txt variant="title" accessibilityRole="header">Delivery code</Txt>
          <Txt variant="caption" color="muted">Ask the customer for their four-digit code.</Txt>
        </View>
      </View>

      {locked ? (
        <View accessibilityRole="alert" style={[styles.message, { backgroundColor: t.redbg, borderColor: t.red }]}>
          <Icon name="lock" size={18} color={t.red} />
          <View style={{ flex: 1 }}>
            <Txt bold color="red" style={{ fontSize: 13 }}>Too many wrong codes</Txt>
            <Txt variant="small" color="red">This delivery is locked for 24 hours. Contact AVDAN support.</Txt>
          </View>
        </View>
      ) : (
        <>
          <Pressable accessible={false} onPress={() => input.current?.focus()} style={styles.boxes}>
            {Array.from({ length: CODE_LENGTH }, (_, i) => (
              <View
                key={i}
                style={[
                  styles.box,
                  {
                    backgroundColor: t.soft,
                    borderColor: error ? t.red : value[i] || (focused && i === value.length) ? t.focus : t.line,
                  },
                ]}
              >
                <Txt bold maxFontSizeMultiplier={1.4} style={{ fontSize: 22, lineHeight: 28, color: value[i] ? t.ink : t.muted }}>{value[i] ?? '·'}</Txt>
              </View>
            ))}
            <TextInput
              ref={input}
              value={value}
              onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, CODE_LENGTH))}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              editable={!disabled}
              keyboardType="number-pad"
              autoComplete="off"
              caretHidden
              accessibilityLabel="Four-digit delivery code"
              style={styles.input}
            />
          </Pressable>
          {error ? (
            <View accessibilityRole="alert" style={[styles.message, { backgroundColor: t.redbg, borderColor: t.red }]}>
              <Icon name="alert" size={18} color={t.red} />
              <Txt variant="small" color="red" style={{ flex: 1 }}>{error}</Txt>
            </View>
          ) : null}
          <Txt variant="caption" color="muted">
            Five wrong codes lock this delivery. Only complete it after verifying the code.
          </Txt>
        </>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tile: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  boxes: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, height: 52, borderWidth: 1, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  // Covers the boxes so a long press offers Paste; invisible so only the boxes show.
  input: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.02, color: 'transparent', fontSize: 1 },
  message: { flexDirection: 'row', gap: 9, borderWidth: 1, borderRadius: 14, padding: 12 },
})
