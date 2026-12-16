import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, RefreshControl, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Box, EmptyBlock, ShimmerBlock, SquareBtn, Txt, useDesign } from '@avdan/mobile'

import { NewPickupAlert } from '@/modules/rider/components/new-pickup-alert'

interface Props {
  title: string
  onRefresh?: () => void
  refreshing?: boolean
  children: ReactNode
}

/** A pushed profile screen: back bar, then one scrolling column that clears the keyboard. */
export function ScreenFrame({ title, onRefresh, refreshing = false, children }: Props) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const back = () => (router.canGoBack() ? router.back() : router.replace('/profile'))
  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={[styles.bar, { paddingTop: insets.top, borderBottomColor: t.line }]}>
        <SquareBtn icon="left" label="Back" size={25} onPress={back} />
        <Txt variant="section" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{title}</Txt>
      </View>
      <NewPickupAlert />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled"
          refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={t.blue} /> : undefined}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  )
}

export function ErrorCard({ title = 'Could not load this screen', onRetry }: { title?: string; onRetry: () => void }) {
  return (
    <Box>
      <EmptyBlock icon="alert" title={title} text="Check your connection and try again." action="Try again" onAction={onRetry} />
    </Box>
  )
}

export function LoadingBlocks() {
  return (
    <View style={{ gap: 12 }} accessibilityLabel="Loading" accessible>
      <ShimmerBlock height={16} width="48%" />
      <ShimmerBlock height={120} radius={16} />
      <View style={styles.pair}>
        <View style={{ flex: 1 }}><ShimmerBlock height={120} radius={16} /></View>
        <View style={{ flex: 1 }}><ShimmerBlock height={120} radius={16} /></View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingBottom: 8, borderBottomWidth: 1 },
  body: { padding: 16, gap: 14, paddingBottom: 28 },
  pair: { flexDirection: 'row', gap: 10 },
})
