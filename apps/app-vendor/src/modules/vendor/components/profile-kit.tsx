import { useMemo, useState, type ComponentRef, type ReactNode, type RefObject } from 'react'
import {
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import {
  Box,
  EmptyBlock,
  Icon,
  Notice,
  SearchBar,
  ShimmerBlock,
  SquareBtn,
  Toolbar,
  Txt,
  useDesign,
  useUnreadNotifications,
} from '@avdan/mobile'

import { useOnline } from '../hooks/use-account'

export const EDGE = 18

/** "GTBank · ••••6789": only the last four digits are ever shown. Never log the full number. */
export function maskAccount(accountNumber: string | null | undefined): string {
  if (!accountNumber) return '••••'
  return `••••${accountNumber.slice(-4)}`
}

/**
 * Shared frame for the profile screens: design toolbar with back and the notification bell, an
 * offline banner, a keyboard-aware scroll body and an optional sticky action bar.
 */
export function ProfileFrame({
  title,
  children,
  footer,
  onBack,
  bell = true,
  refreshing,
  onRefresh,
  contentStyle,
  scrollRef,
  onContentSizeChange,
}: {
  title: string
  children: ReactNode
  footer?: ReactNode
  onBack?: () => void
  bell?: boolean
  refreshing?: boolean
  onRefresh?: () => void
  contentStyle?: StyleProp<ViewStyle>
  scrollRef?: RefObject<ComponentRef<typeof ScrollView> | null>
  onContentSizeChange?: () => void
}) {
  const { t } = useDesign()
  const router = useRouter()
  const online = useOnline()
  const { data: unread } = useUnreadNotifications({ enabled: bell })

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar
        title={title}
        onBack={onBack ?? (() => router.back())}
        right={
          bell ? (
            <SquareBtn
              icon="bell"
              label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
              dot={!!unread}
              onPress={() => router.push('/profile/notifications' as Href)}
            />
          ) : undefined
        }
      />
      <View style={{ height: 1, backgroundColor: t.line }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          ref={scrollRef}
          onContentSizeChange={onContentSizeChange}
          contentContainerStyle={[styles.body, contentStyle]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={t.primary} /> : undefined}
        >
          {!online ? (
            <Notice tone="warn" icon="offline">
              You are offline. What you see may be out of date, and changes are paused until you reconnect.
            </Notice>
          ) : null}
          {children}
        </ScrollView>
        {footer}
      </KeyboardAvoidingView>
    </View>
  )
}

/** Skeleton rows while a screen's first request is in flight. */
export function LoadingBlocks({ rows = [96, 56, 56] }: { rows?: number[] }) {
  return (
    <View accessibilityLabel="Loading" style={{ gap: 14 }}>
      {rows.map((h, i) => (
        <ShimmerBlock key={i} height={h} radius={16} />
      ))}
    </View>
  )
}

/** A failed first load: distinguishes "could not reach the server" from an empty list. */
export function ErrorBlock({ title, onRetry }: { title: string; onRetry: () => void }) {
  const online = useOnline()
  return (
    <EmptyBlock
      icon="offline"
      tone="danger"
      title={title}
      text={online ? 'Something went wrong on our side. Try again in a moment.' : 'Check your connection and try again.'}
      action="Try again"
      onAction={onRetry}
    />
  )
}

/** Titled card section used across the profile forms. */
export function Panel({ title, children, style }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={{ gap: 10 }}>
      {title ? <Txt variant="section" accessibilityRole="header" style={{ fontSize: 19 }}>{title}</Txt> : null}
      <Box style={[{ gap: 14 }, style]}>{children}</Box>
    </View>
  )
}

export interface PickerOption {
  key: string
  label: string
  hint?: string
}

/**
 * Full-height searchable picker (state, local government, bank). A virtualised list, so the
 * ~600 option bank and LGA lists stay smooth.
 */
export function PickerModal({
  visible,
  title,
  options,
  selected,
  onSelect,
  onClose,
  searchPlaceholder,
  loading,
  emptyText = 'Nothing matches that search.',
}: {
  visible: boolean
  title: string
  options: PickerOption[]
  selected?: string
  onSelect: (key: string) => void
  onClose: () => void
  searchPlaceholder?: string
  loading?: boolean
  emptyText?: string
}) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const [query, setQuery] = useState('')
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  }, [options, query])

  const close = () => {
    setQuery('')
    onClose()
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={{ flex: 1, backgroundColor: t.bg, paddingTop: Platform.OS === 'ios' ? 8 : insets.top }}>
        <View style={styles.pickerHead}>
          <Txt variant="section" accessibilityRole="header" style={{ flex: 1 }}>{title}</Txt>
          <SquareBtn icon="x" label="Close" onPress={close} />
        </View>
        <View style={{ paddingHorizontal: EDGE, paddingBottom: 8 }}>
          <SearchBar value={query} onChangeText={setQuery} placeholder={searchPlaceholder ?? 'Search'} />
        </View>
        {loading ? (
          <View style={{ padding: EDGE, gap: 10 }}>
            {[0, 1, 2, 3, 4].map((i) => (
              <ShimmerBlock key={i} height={48} radius={12} />
            ))}
          </View>
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(o) => o.key}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
            ListEmptyComponent={
              <Txt color="muted" style={{ textAlign: 'center', padding: 28 }}>{emptyText}</Txt>
            }
            renderItem={({ item }) => {
              const on = item.key === selected
              return (
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={item.label}
                  onPress={() => {
                    setQuery('')
                    onSelect(item.key)
                  }}
                  style={({ pressed }) => [
                    styles.pickerRow,
                    { backgroundColor: on ? t.faint : 'transparent', opacity: pressed ? 0.6 : 1, borderBottomColor: t.line },
                  ]}
                >
                  <View style={{ flex: 1 }}>
                    <Txt bold={on}>{item.label}</Txt>
                    {item.hint ? <Txt variant="caption" color="muted">{item.hint}</Txt> : null}
                  </View>
                  {on ? <Icon name="check" size={20} color={t.blue} /> : null}
                </Pressable>
              )
            }}
          />
        )}
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 14, paddingBottom: 30, gap: 18 },
  pickerHead: { flexDirection: 'row', alignItems: 'center', paddingLeft: EDGE, paddingRight: 8, minHeight: 56 },
  pickerRow: {
    minHeight: 52,
    paddingHorizontal: EDGE,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
})
