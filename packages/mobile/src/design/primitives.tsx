import { useEffect, useRef, type ComponentRef, type ReactNode } from 'react'
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useDesign } from './context'
import { Icon, type IconName } from './icon'
import { Txt } from './text'
import { designFont, toneColors, type DesignTone } from './tokens'

/* ── Buttons ─────────────────────────────────────────────────────────────── */

interface BtnProps {
  label: string
  onPress?: () => void
  variant?: 'primary' | 'secondary' | 'danger'
  small?: boolean
  busy?: boolean
  /** Shown while busy, describing the active request. Falls back to the label. */
  busyLabel?: string
  disabled?: boolean
  icon?: IconName
  iconRight?: IconName
  style?: StyleProp<ViewStyle>
}

/** Filled / secondary / destructive button. Width is held while busy; duplicate presses ignored. */
export function Btn({ label, onPress, variant = 'primary', small, busy, busyLabel, disabled, icon, iconRight, style }: BtnProps) {
  const { t, action, touch } = useDesign()
  const off = disabled || busy
  const bg = variant === 'primary' ? (disabled ? t.soft : t.primary) : variant === 'danger' ? t.redbg : t.bg
  const fg = variant === 'primary' ? (disabled ? t.muted : '#ffffff') : variant === 'danger' ? t.red : t.ink
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={busy && busyLabel ? busyLabel : label}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.btn,
        {
          minHeight: small ? touch : action,
          borderRadius: small ? 12 : 14,
          paddingHorizontal: small ? 13 : 16,
          paddingVertical: small ? 8 : 11,
          backgroundColor: bg,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: t.line,
          opacity: pressed ? 0.85 : disabled && variant !== 'primary' ? 0.53 : 1,
        },
        style,
      ]}
    >
      {busy ? <ActivityIndicator size="small" color={fg} /> : icon ? <Icon name={icon} size={small ? 16 : 19} color={fg} /> : null}
      <Txt bold color="ink" style={{ color: fg, fontSize: small ? 13 : 15, textAlign: 'center' }}>
        {busy && busyLabel ? busyLabel : label}
      </Txt>
      {!busy && iconRight ? <Icon name={iconRight} size={small ? 14 : 16} color={fg} /> : null}
    </Pressable>
  )
}

/** Text-only action ("View all", "Change"). */
export function LinkBtn({ label, onPress, iconRight, tone = 'blue', size = 13 }: { label: string; onPress?: () => void; iconRight?: IconName; tone?: 'blue' | 'red'; size?: number }) {
  const { t, touch } = useDesign()
  const c = tone === 'red' ? t.red : t.blue
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={6} style={[styles.link, { minHeight: touch }]}>
      <Txt bold style={{ color: c, fontSize: size }}>{label}</Txt>
      {iconRight ? <Icon name={iconRight} size={15} color={c} /> : null}
    </Pressable>
  )
}

/** 44x44 icon button, optional unread dot. */
export function SquareBtn({ icon, label, onPress, dot, size = 22, color, filled, disabled }: { icon: IconName; label: string; onPress?: () => void; dot?: boolean; size?: number; color?: string; filled?: boolean; disabled?: boolean }) {
  const { t, touch } = useDesign()
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({ pressed }) => [styles.square, { width: Math.max(44, touch), height: Math.max(44, touch), opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={size} color={color ?? t.ink} filled={filled} />
      {dot ? <View style={[styles.dot, { backgroundColor: t.primary, borderColor: t.bg }]} /> : null}
    </Pressable>
  )
}

/* ── Chips, pills, steppers ──────────────────────────────────────────────── */

export function Chip({ label, selected, disabled, swatch, icon, onPress, accessibilityLabel }: { label: string; selected?: boolean; disabled?: boolean; swatch?: string; icon?: IconName; onPress?: () => void; accessibilityLabel?: string }) {
  const { t, touch } = useDesign()
  const on = selected && !disabled
  const fg = disabled ? t.muted : on ? t.blue : t.ink
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!disabled, selected: !!selected }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.chip, { minHeight: touch, minWidth: touch, borderColor: on ? t.blue : t.line, backgroundColor: on ? t.faint : t.bg }]}
    >
      {swatch ? <View style={[styles.swatch, { backgroundColor: swatch, borderColor: t.line }]} /> : null}
      {icon ? <Icon name={icon} size={16} color={fg} /> : null}
      <Txt bold style={{ color: fg, fontSize: 13, flexShrink: 1, textDecorationLine: disabled ? 'line-through' : 'none' }}>{label}</Txt>
    </Pressable>
  )
}

export function Pill({ label, tone, icon }: { label: string; tone?: DesignTone | 'soft'; icon?: IconName }) {
  const { t } = useDesign()
  const c = tone && tone !== 'soft' ? toneColors(t, tone) : { bg: t.soft, fg: t.muted }
  return (
    <View style={[styles.pill, { backgroundColor: c.bg }]}>
      {icon ? <Icon name={icon} size={13} color={c.fg} /> : null}
      <Txt bold style={{ color: c.fg, fontSize: 12, lineHeight: 15 }}>{label}</Txt>
    </View>
  )
}

/** Always renders the label; colour is never the only signal. */
export function StatusPill({ label, tone }: { label: string; tone: DesignTone | 'soft' }) {
  return <Pill label={label} tone={tone} />
}

export function Stepper({ value, min = 1, max, busy, item, onChange }: { value: number; min?: number; max: number; busy?: boolean; item: string; onChange: (n: number) => void }) {
  const { t, touch } = useDesign()
  const btn = (dir: 1 | -1) => {
    const next = value + dir
    const off = !!busy || next < min || next > max
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${dir < 0 ? 'Decrease' : 'Increase'} ${item} quantity`}
        accessibilityState={{ disabled: off }}
        disabled={off}
        onPress={() => onChange(next)}
        style={[styles.stepBtn, { minWidth: touch, minHeight: touch }]}
      >
        <Icon name={dir < 0 ? 'minus' : 'plus'} size={18} color={off ? t.muted : t.ink} />
      </Pressable>
    )
  }
  return (
    <View style={[styles.stepper, { borderColor: t.line, backgroundColor: t.bg }]}>
      {btn(-1)}
      <Txt bold accessibilityLiveRegion="polite" style={{ minWidth: 21, textAlign: 'center' }}>{String(value)}</Txt>
      {btn(1)}
    </View>
  )
}

/* ── Fields ──────────────────────────────────────────────────────────────── */

interface FieldProps extends TextInputProps {
  label?: string
  icon?: IconName
  error?: string
  right?: ReactNode
}

export function Field({ label, icon, error, right, style, ...input }: FieldProps) {
  const { t } = useDesign()
  const ref = useRef<ComponentRef<typeof TextInput>>(null)
  return (
    <View style={{ gap: 7 }}>
      {label ? <Txt bold style={{ fontSize: 14 }}>{label}</Txt> : null}
      <Pressable
        accessible={false}
        onPress={() => ref.current?.focus()}
        style={[styles.field, { borderColor: error ? t.red : t.line, backgroundColor: t.bg }]}
      >
        {icon ? <Icon name={icon} size={19} color={t.muted} /> : null}
        <TextInput
          ref={ref}
          accessibilityLabel={label ?? input.placeholder}
          placeholderTextColor={t.muted}
          selectionColor={t.primary}
          {...input}
          style={[{ flex: 1, minHeight: 28, padding: 0, color: t.ink, fontFamily: designFont.regular, fontSize: 15 }, style]}
        />
        {/* A 44-48pt button must not make this field taller than its neighbours. */}
        {right ? <View style={{ marginVertical: -10, marginRight: -10 }}>{right}</View> : null}
      </Pressable>
      {error ? <Txt color="red" variant="small" accessibilityLiveRegion="polite">{error}</Txt> : null}
    </View>
  )
}

export function SearchBar({ value, onChangeText, placeholder = 'Search products and stores', onPress, autoFocus, onSubmit, editable = true }: { value?: string; onChangeText?: (s: string) => void; placeholder?: string; onPress?: () => void; autoFocus?: boolean; onSubmit?: () => void; editable?: boolean }) {
  const { t } = useDesign()
  const body = (
    <View style={[styles.search, { backgroundColor: t.soft, borderColor: t.soft }]}>
      <Icon name="search" size={20} color={t.muted} />
      {editable ? (
        <TextInput
          accessibilityLabel={placeholder}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={t.muted}
          autoFocus={autoFocus}
          returnKeyType="search"
          onSubmitEditing={onSubmit}
          style={{ flex: 1, padding: 0, color: t.ink, fontFamily: designFont.regular, fontSize: 15 }}
        />
      ) : (
        <Txt color="muted" style={{ flex: 1 }}>{placeholder}</Txt>
      )}
      {editable && value ? <SquareBtn icon="x" label="Clear search" size={18} onPress={() => onChangeText?.('')} /> : null}
    </View>
  )
  if (!editable && onPress) {
    return <Pressable accessibilityRole="search" accessibilityLabel={placeholder} onPress={onPress}>{body}</Pressable>
  }
  return body
}

/* ── Surfaces ────────────────────────────────────────────────────────────── */

export function Box({ children, style, onPress, label }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; label?: string }) {
  const { t } = useDesign()
  const base = [styles.box, { borderColor: t.line, backgroundColor: t.bg }, style]
  if (onPress) {
    return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={base}>{children}</Pressable>
  }
  return <View style={base}>{children}</View>
}

export function Divider() {
  const { t } = useDesign()
  return <View style={{ height: StyleSheet.hairlineWidth > 0 ? 1 : 1, backgroundColor: t.line }} />
}

export function Notice({ children, tone = 'soft', icon = 'info' }: { children: ReactNode; tone?: DesignTone | 'soft'; icon?: IconName }) {
  const { t } = useDesign()
  const c = tone === 'soft' ? { bg: t.soft, fg: t.ink } : toneColors(t, tone === 'info' ? 'info' : tone)
  const fg = tone === 'soft' || tone === 'info' ? (tone === 'info' ? t.blue : t.ink) : c.fg
  return (
    <View accessibilityRole="alert" style={[styles.notice, { backgroundColor: c.bg }]}>
      <Icon name={icon} size={18} color={fg} />
      <Txt variant="small" style={{ flex: 1, color: fg }}>{children}</Txt>
    </View>
  )
}

export function EmptyBlock({ icon, title, text, action, onAction, tone }: { icon: IconName; title: string; text?: string; action?: string; onAction?: () => void; tone?: 'danger' }) {
  const { t } = useDesign()
  return (
    <View style={styles.empty}>
      <View style={[styles.iconBig, { backgroundColor: tone === 'danger' ? t.redbg : t.faint }]}>
        <Icon name={icon} size={40} color={tone === 'danger' ? t.red : t.blue} />
      </View>
      <Txt variant="section" accessibilityRole="header" style={{ textAlign: 'center', fontSize: 24, lineHeight: 28 }}>{title}</Txt>
      {text ? <Txt color="muted" style={{ textAlign: 'center' }}>{text}</Txt> : null}
      {action && onAction ? <Btn label={action} onPress={onAction} style={{ minWidth: 172, marginTop: 9 }} /> : null}
    </View>
  )
}

export function Bubble({ icon, tone = 'faint' }: { icon: IconName; tone?: 'faint' | 'soft' | 'bg' }) {
  const { t } = useDesign()
  return (
    <View style={[styles.bubble, { backgroundColor: tone === 'faint' ? t.faint : tone === 'soft' ? t.soft : t.bg }]}>
      <Icon name={icon} size={22} color={t.blue} />
    </View>
  )
}

export function ShimmerBlock({ height, width = '100%', radius = 9 }: { height: number; width?: number | `${number}%`; radius?: number }) {
  const { t } = useDesign()
  const v = useRef(new Animated.Value(0.55)).current
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 725, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.55, duration: 725, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ]),
    )
    loop.start()
    return () => loop.stop()
  }, [v])
  return <Animated.View accessible={false} style={{ height, width, borderRadius: radius, backgroundColor: t.line, opacity: v }} />
}

/* ── Sheet ───────────────────────────────────────────────────────────────── */

export function Sheet({ visible, title, onClose, children, keyboardAware }: { visible: boolean; title: string; onClose: () => void; children: ReactNode; /** Lift the sheet above the keyboard (for sheets with inputs). */ keyboardAware?: boolean }) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const fade = useRef(new Animated.Value(0)).current
  const slide = useRef(new Animated.Value(40)).current
  useEffect(() => {
    if (!visible) return
    fade.setValue(0)
    slide.setValue(40)
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(slide, { toValue: 0, mass: 1, stiffness: 320, damping: 32, useNativeDriver: true }),
    ]).start()
  }, [visible, fade, slide])
  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent>
      <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,9,30,0.45)', opacity: fade }]}>
        <Pressable accessibilityLabel="Close" accessibilityRole="button" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <KeyboardAvoidingView pointerEvents="box-none" behavior="padding" enabled={!!keyboardAware} style={styles.sheetWrap}>
        <Animated.View
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: t.bg, paddingBottom: 13 + insets.bottom, maxHeight: '88%', transform: [{ translateY: slide }] }]}
        >
          <View style={[styles.handle, { backgroundColor: t.line }]} />
          <View style={styles.sheetHead}>
            <Txt variant="section" accessibilityRole="header" style={{ flex: 1 }}>{title}</Txt>
            <SquareBtn icon="x" label="Close" onPress={onClose} />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 16 }}>{children}</ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  )
}

/* ── Bars ────────────────────────────────────────────────────────────────── */

/** Sticky action row above any tab bar. Pass `inset` only when no tab bar below consumes it. */
export function ActionBar({ children, inset = true }: { children: ReactNode; inset?: boolean }) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.actionBar, { borderTopColor: t.line, backgroundColor: t.bg, paddingBottom: 12 + (inset ? insets.bottom : 0) }]}>
      {children}
    </View>
  )
}

/** Inline header: back, centred title, contextual icon. Equal 48-wide side slots. */
export function Toolbar({ title, onBack, right }: { title: string; onBack?: () => void; right?: ReactNode }) {
  const { t, android } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.toolbar, { paddingTop: insets.top + 3, backgroundColor: t.bg }]}>
      <View style={styles.side}>{onBack ? <SquareBtn icon="left" label="Back" size={25} onPress={onBack} /> : null}</View>
      <Txt variant="title" accessibilityRole="header" numberOfLines={1} style={{ flex: 1, textAlign: android ? 'left' : 'center', fontSize: 18, paddingLeft: android ? 5 : 0, color: t.ink }}>{title}</Txt>
      <View style={[styles.side, { alignItems: 'flex-end' }]}>{right}</View>
    </View>
  )
}

/** Large tab title with optional trailing tools. */
export function BigTitle({ title, right }: { title: string; right?: ReactNode }) {
  const insets = useSafeAreaInsets()
  return (
    <View style={[styles.bigTitle, { paddingTop: insets.top + 6 }]}>
      <Txt variant="largeTitle" accessibilityRole="header" style={{ flex: 1 }}>{title}</Txt>
      {right}
    </View>
  )
}

/** Row used inside lists of settings and account links. */
export function MenuRow({ icon, label, onPress, trailing, tone }: { icon: IconName; label: string; onPress?: () => void; trailing?: ReactNode; tone?: 'danger' }) {
  const { t } = useDesign()
  const c = tone === 'danger' ? t.red : t.blue
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.menu, { opacity: pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={21} color={c} />
      <Txt bold style={{ flex: 1, fontSize: 14.5, color: tone === 'danger' ? t.red : t.ink }}>{label}</Txt>
      {trailing}
      {trailing ? null : <Icon name="right" size={17} color={t.muted} />}
    </Pressable>
  )
}

/** Section heading with an optional "View all" style link. */
export function BlockTitle({ title, link, onLink }: { title: string; link?: string; onLink?: () => void }) {
  return (
    <View style={styles.blockTitle}>
      <Txt variant="section" accessibilityRole="header" style={{ fontSize: 20, flex: 1 }}>{title}</Txt>
      {link && onLink ? <LinkBtn label={link} onPress={onLink} iconRight="right" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  btn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 4, justifyContent: 'center' },
  square: { alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', top: 8, right: 9, width: 10, height: 10, borderRadius: 5, borderWidth: 2 },
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, borderRadius: 13, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 9, maxWidth: '100%' },
  swatch: { height: 14, width: 14, borderRadius: 7, borderWidth: 1 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingVertical: 6, paddingHorizontal: 9, borderRadius: 9 },
  stepper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 14 },
  stepBtn: { alignItems: 'center', justifyContent: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, minHeight: 48, paddingHorizontal: 13, paddingVertical: 10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, minHeight: 47, paddingHorizontal: 12 },
  box: { borderWidth: 1, borderRadius: 18, padding: 15 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 9, padding: 13, borderRadius: 14 },
  empty: { alignItems: 'center', gap: 13, paddingVertical: 25, paddingHorizontal: 10 },
  iconBig: { height: 88, width: 88, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  bubble: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 26, borderTopRightRadius: 26, paddingTop: 10, paddingHorizontal: 18 },
  handle: { width: 38, height: 5, borderRadius: 12, alignSelf: 'center', marginBottom: 5 },
  sheetHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  actionBar: { borderTopWidth: 1, paddingHorizontal: 18, paddingTop: 13 },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingBottom: 7 },
  side: { width: 48, alignItems: 'flex-start' },
  bigTitle: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 18, paddingRight: 14, paddingBottom: 10, minHeight: 58 },
  menu: { minHeight: 53, flexDirection: 'row', alignItems: 'center', gap: 12 },
  blockTitle: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44, gap: 6 },
})
