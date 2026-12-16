import { useState } from 'react'
import { Platform, Pressable, StyleSheet, View } from 'react-native'
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker'
import { Btn, Icon, Sheet, Txt, useDesign, useTheme } from '@avdan/mobile'

const formatShort = (d: Date) => d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })

/** `YYYY-MM-DD` (the shape the Earnings range and the API use) <-> a local-time Date. */
export function isoToDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return null
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]))
  return Number.isNaN(d.getTime()) ? null : d
}

export function dateToIso(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

interface Props {
  label: string
  /** `YYYY-MM-DD`, or '' when no date is chosen. */
  value: string
  onChange: (iso: string) => void
  maximumDate?: Date
  minimumDate?: Date
}

/**
 * A tappable date box that opens the platform's own date picker (the system dialog on Android,
 * an inline calendar in a bottom sheet on iOS). Replaces typing YYYY-MM-DD by hand.
 */
export function DateField({ label, value, onChange, maximumDate, minimumDate }: Props) {
  const { t } = useDesign()
  const { isDark } = useTheme()
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<Date>(new Date())
  const current = isoToDate(value)

  const show = () => {
    setDraft(current ?? new Date())
    setOpen(true)
  }

  const onAndroid = (event: DateTimePickerEvent, date?: Date) => {
    setOpen(false)
    if (event.type === 'set' && date) onChange(dateToIso(date))
  }

  return (
    <View style={{ gap: 7 }}>
      <Txt bold style={{ fontSize: 14 }}>{label}</Txt>
      <Pressable
        onPress={show}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current ? formatShort(current) : 'not set'}. Double tap to choose a date.`}
        style={[styles.box, { borderColor: t.line, backgroundColor: t.bg }]}
      >
        <Icon name="clock" size={19} color={t.muted} />
        <Txt style={{ flex: 1, color: current ? t.ink : t.muted, fontSize: 15 }}>
          {current ? formatShort(current) : 'Choose date'}
        </Txt>
      </Pressable>

      {open && Platform.OS === 'android' ? (
        <DateTimePicker value={draft} mode="date" display="default" maximumDate={maximumDate} minimumDate={minimumDate} onChange={onAndroid} />
      ) : null}

      {Platform.OS === 'ios' ? (
        <Sheet visible={open} title={label} onClose={() => setOpen(false)}>
          <DateTimePicker
            value={draft}
            mode="date"
            display="inline"
            themeVariant={isDark ? 'dark' : 'light'}
            maximumDate={maximumDate}
            minimumDate={minimumDate}
            onChange={(_e, date) => date && setDraft(date)}
          />
          <Btn
            label="Done"
            onPress={() => {
              onChange(dateToIso(draft))
              setOpen(false)
            }}
          />
        </Sheet>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, minHeight: 48, paddingHorizontal: 13, paddingVertical: 10 },
})
