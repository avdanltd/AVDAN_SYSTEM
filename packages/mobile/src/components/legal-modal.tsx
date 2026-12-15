import { useRef, type ComponentRef } from 'react'
import { Linking, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { X } from 'lucide-react-native'
import { create } from 'zustand'
import { LEGAL_DOCS, legalSlug, parseLegalInline, type LegalBlock, type LegalDocKey } from '@avdan/types'

import { fonts, radius, spacing } from '../theme/tokens'
import { useTheme } from '../theme/context'
import { Button } from './ui'

const SITE = 'https://avdanstore.com'
const WEB_PATH: Record<LegalDocKey, string> = { terms: '/terms', privacy: '/privacy', delete: '/delete-account' }

interface LegalState {
  doc: LegalDocKey | null
  open: (doc: LegalDocKey) => void
  close: () => void
}

const useLegalStore = create<LegalState>((set) => ({
  doc: null,
  open: (doc) => set({ doc }),
  close: () => set({ doc: null }),
}))

/** Opens the Terms / Privacy Policy / account-deletion text in the in-app modal. Call from anywhere. */
export function openLegal(doc: LegalDocKey): void {
  useLegalStore.getState().open(doc)
}

/** Hook form of `openLegal`, for components that prefer a hook. */
export function useLegalModal(): { openLegal: (doc: LegalDocKey) => void; closeLegal: () => void } {
  const open = useLegalStore((s) => s.open)
  const close = useLegalStore((s) => s.close)
  return { openLegal: open, closeLegal: close }
}

/** Only mailto: and https: links are followed; a site path ("/delete-account") opens on the web. */
function followLink(href: string): void {
  const url = href.startsWith('/') ? `${SITE}${href}` : href
  if (url.startsWith('mailto:') || url.startsWith('https://')) void Linking.openURL(url)
}

function Inline({ text, color, link }: { text: string; color: string; link: string }) {
  return (
    <>
      {parseLegalInline(text).map((seg, i) => {
        if (seg.kind === 'bold') return <Text key={i} style={{ fontFamily: fonts.sansBold, color }}>{seg.text}</Text>
        if (seg.kind === 'italic') return <Text key={i} style={{ fontStyle: 'italic' }}>{seg.text}</Text>
        if (seg.kind === 'link') {
          return (
            <Text key={i} accessibilityRole="link" onPress={() => followLink(seg.href)} style={{ color: link, fontFamily: fonts.sansSemiBold, textDecorationLine: 'underline' }}>
              {seg.text}
            </Text>
          )
        }
        return seg.text
      })}
    </>
  )
}

function Blocks({ blocks, body, strong, link }: { blocks: LegalBlock[]; body: string; strong: string; link: string }) {
  return (
    <>
      {blocks.map((b, i) =>
        b.type === 'p' ? (
          <Text key={i} style={[styles.p, { color: body }]}>
            <Inline text={b.text} color={strong} link={link} />
          </Text>
        ) : (
          <View key={i} style={styles.ul}>
            {b.items.map((item, j) => (
              <View key={j} style={styles.li}>
                <Text style={[styles.p, { color: body }]}>{'•'}</Text>
                <Text style={[styles.p, styles.liText, { color: body }]}>
                  <Inline text={item} color={strong} link={link} />
                </Text>
              </View>
            ))}
          </View>
        ),
      )}
    </>
  )
}

/**
 * Mount once in each app's root layout. Shows the document chosen with `openLegal(...)` as a
 * full-screen modal (page sheet on iOS) read from the shared `@avdan/types` legal data, so the
 * website and every app always show the same words.
 */
export function LegalModalHost() {
  const doc = useLegalStore((s) => s.doc)
  const close = useLegalStore((s) => s.close)
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const offsets = useRef<Record<string, number>>({})
  const data = doc ? LEGAL_DOCS.documents[doc] : null

  return (
    <Modal visible={doc !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={close} statusBarTranslucent>
      {doc && data ? (
        <View style={[styles.screen, { backgroundColor: colors.background, paddingTop: insets.top }]}>
          <View style={[styles.head, { borderBottomColor: colors.border }]}>
            <Text accessibilityRole="header" style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
              {data.title}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Close" hitSlop={8} onPress={close} style={[styles.close, { backgroundColor: colors.muted }]}>
              <X size={20} color={colors.foreground} />
            </Pressable>
          </View>

          <ScrollView ref={scroll} contentContainerStyle={[styles.content, { paddingBottom: spacing.xl }]} showsVerticalScrollIndicator={false}>
            <Text style={[styles.updated, { color: colors.mutedForeground }]}>Last updated {LEGAL_DOCS.updated}</Text>
            <Blocks blocks={data.intro} body={colors.foreground} strong={colors.foreground} link={colors.primary} />

            <View style={[styles.toc, { borderColor: colors.border, backgroundColor: colors.backgroundElevated }]}>
              <Text style={[styles.tocTitle, { color: colors.foreground }]}>Contents</Text>
              {data.sections.map((s, i) => (
                <Pressable
                  key={s.heading}
                  accessibilityRole="link"
                  onPress={() => scroll.current?.scrollTo({ y: Math.max(0, (offsets.current[legalSlug(s.heading)] ?? 0) - spacing.sm), animated: true })}
                  style={styles.tocRow}
                >
                  <Text style={[styles.tocNum, { color: colors.mutedForeground }]}>{i + 1}.</Text>
                  <Text style={[styles.tocLabel, { color: colors.primary }]}>{s.heading}</Text>
                </Pressable>
              ))}
            </View>

            {data.sections.map((s, i) => (
              <View
                key={s.heading}
                style={styles.section}
                onLayout={(e) => {
                  offsets.current[legalSlug(s.heading)] = e.nativeEvent.layout.y
                }}
              >
                <Text accessibilityRole="header" style={[styles.h2, { color: colors.foreground }]}>
                  {i + 1}. {s.heading}
                </Text>
                <Blocks blocks={s.body} body={colors.mutedForeground} strong={colors.foreground} link={colors.primary} />
              </View>
            ))}
          </ScrollView>

          <View style={[styles.foot, { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, spacing.md) }]}>
            <Button label="Open on the web" variant="outline" onPress={() => void Linking.openURL(`${SITE}${WEB_PATH[doc]}`)} />
          </View>
        </View>
      ) : null}
    </Modal>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth },
  title: { flex: 1, fontFamily: fonts.sansBold, fontSize: 20 },
  close: { width: 40, height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  content: { padding: spacing.lg, gap: spacing.md },
  updated: { fontFamily: fonts.sans, fontSize: 13 },
  p: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22 },
  ul: { gap: spacing.xs },
  li: { flexDirection: 'row', gap: spacing.sm, paddingLeft: spacing.xs },
  liText: { flex: 1 },
  toc: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: 2 },
  tocTitle: { fontFamily: fonts.sansBold, fontSize: 15, marginBottom: spacing.xs },
  tocRow: { flexDirection: 'row', gap: spacing.sm, minHeight: 36, alignItems: 'center' },
  tocNum: { width: 24, textAlign: 'right', fontFamily: fonts.sans, fontSize: 14 },
  tocLabel: { flex: 1, fontFamily: fonts.sansMedium, fontSize: 14 },
  section: { gap: spacing.sm, marginTop: spacing.sm },
  h2: { fontFamily: fonts.sansBold, fontSize: 18, lineHeight: 24 },
  foot: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, borderTopWidth: StyleSheet.hairlineWidth },
})
