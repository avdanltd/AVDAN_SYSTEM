import type { ReactNode } from 'react'
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { AvdanStackedLogo, Divider, LinkBtn, SquareBtn, Txt, openLegal, useDesign } from '@avdan/mobile'
import { CONTACT_EMAILS } from '@avdan/types'

interface Props {
  title: string
  subtitle?: string
  /** A back bar with its own title, on every step after the first. */
  barTitle?: string
  onBack?: () => void
  children: ReactNode
}

/** Shared frame for every sign-in step: stacked logo, heading, form, support and legal links. */
export function AuthFrame({ title, subtitle, barTitle, onBack, children }: Props) {
  const { t } = useDesign()
  const insets = useSafeAreaInsets()
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: t.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {barTitle ? (
        <View style={[styles.bar, { paddingTop: insets.top, borderBottomColor: t.line }]}>
          {onBack ? <SquareBtn icon="left" label="Back" size={25} onPress={onBack} /> : null}
          <Txt variant="section" numberOfLines={1} style={{ flex: 1 }}>{barTitle}</Txt>
        </View>
      ) : null}
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: barTitle ? 20 : insets.top + 20, paddingBottom: insets.bottom + 24, gap: 14 }}
      >
        <View style={styles.logo}>
          <AvdanStackedLogo placement="header" />
        </View>
        <View style={{ gap: 6, marginTop: 8, marginBottom: 6 }}>
          <Txt variant="hero" accessibilityRole="header" style={{ fontSize: 30, lineHeight: 34 }}>{title}</Txt>
          {subtitle ? <Txt color="muted">{subtitle}</Txt> : null}
        </View>
        {children}
        <Divider />
        <View style={{ alignItems: 'center' }}>
          <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(`mailto:${CONTACT_EMAILS.business}`)} style={styles.help}>
            <Txt variant="small" color="muted">Need help? Contact AVDAN support.</Txt>
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 32 }}>
            <LinkBtn label="Terms" onPress={() => openLegal('terms')} />
            <LinkBtn label="Privacy" onPress={() => openLegal('privacy')} />
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingBottom: 8, borderBottomWidth: 1 },
  logo: { alignSelf: 'flex-start', width: 144, height: 96, alignItems: 'center', justifyContent: 'center' },
  help: { minHeight: 32, justifyContent: 'center' },
})
