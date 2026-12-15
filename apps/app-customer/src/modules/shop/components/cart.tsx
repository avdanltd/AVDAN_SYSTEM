import { useMemo, useState } from 'react'
import { Image, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  ActionBar,
  BigTitle,
  Box,
  Btn,
  Divider,
  EmptyBlock,
  Icon,
  LinkBtn,
  Money,
  Notice,
  Sheet,
  Stepper,
  Txt,
  formatKobo,
  useDesign,
} from '@avdan/mobile'

import { cartProblems, checkLine, type LineCheck } from '../lib/cart-check'
import { useGuestGate } from '../hooks/use-guest-gate'
import { useProductsByIds } from '../hooks/use-checkout'
import { cartCount, cartTotal, groupByVendor, lineKey, roomFor, useCartStore } from '../store/cart.store'
import type { CartLine } from '../types'

const EDGE = 18

function optionsText(line: CartLine): string {
  return [line.size, line.color].filter(Boolean).join(' · ')
}

function LineRow({ line, check, onRemove }: { line: CartLine; check: LineCheck; onRemove: () => void }) {
  const { t } = useDesign()
  const setQuantity = useCartStore((s) => s.setQuantity)
  const room = useCartStore((s) => roomFor(s.lines, line))
  const max = Math.min(room, check.available ?? room)
  const tooMany = check.available !== null && line.quantity > check.available
  const priceChanged = check.freshPriceKobo !== null && check.freshPriceKobo !== line.priceKobo
  const opts = optionsText(line)
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.lineTop}>
        <View style={[styles.thumb, { backgroundColor: t.soft }]}>
          {line.imageUrl ? (
            <Image source={{ uri: line.imageUrl }} resizeMethod="resize" resizeMode="cover" style={StyleSheet.absoluteFill} />
          ) : (
            <Icon name="box" size={22} color={t.muted} />
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Txt bold numberOfLines={2} style={{ letterSpacing: -0.3 }}>{line.name}</Txt>
          {opts ? <Txt variant="caption" color="muted">{opts}</Txt> : null}
          <Money label={formatKobo(line.priceKobo * line.quantity)} size={16} />
          {line.quantity > 1 ? <Txt variant="caption" color="muted">{`${formatKobo(line.priceKobo)} each`}</Txt> : null}
        </View>
      </View>
      {check.gone ? (
        <Txt variant="small" color="red" bold>No longer available. Remove it to continue.</Txt>
      ) : tooMany ? (
        <Txt variant="small" color="red" bold>
          {check.available === 0 ? 'Sold out. Remove it to continue.' : `Only ${check.available} available. Reduce the quantity.`}
        </Txt>
      ) : null}
      {priceChanged && check.freshPriceKobo !== null ? (
        <Txt variant="small" color="warn" bold>{`The price is now ${formatKobo(check.freshPriceKobo)}. Your total is confirmed at checkout.`}</Txt>
      ) : null}
      <View style={styles.lineActions}>
        <Btn small variant="secondary" icon="trash" label="Remove" onPress={onRemove} />
        <Stepper
          item={line.name}
          value={line.quantity}
          max={Math.max(max, line.quantity)}
          onChange={(n) => setQuantity(lineKey(line), n)}
        />
      </View>
    </View>
  )
}

export function Cart() {
  const { t } = useDesign()
  const router = useRouter()
  const gate = useGuestGate()
  const lines = useCartStore((s) => s.lines)
  const remove = useCartStore((s) => s.remove)
  const [removing, setRemoving] = useState<CartLine | null>(null)

  const groups = useMemo(() => groupByVendor(lines), [lines])
  const total = useMemo(() => cartTotal(lines), [lines])
  const count = cartCount(lines)

  const productIds = useMemo(() => [...new Set(lines.map((l) => l.productId))], [lines])
  const { data: freshData } = useProductsByIds(productIds)
  const fresh = useMemo(() => (freshData ? new Map(freshData.items.map((p) => [p.id, p])) : null), [freshData])

  const problems = useMemo(() => cartProblems(groups, fresh), [groups, fresh])

  const goCheckout = () =>
    gate(
      { title: 'Sign in to check out', text: 'Your cart is saved. Sign in or create an account to pay and track your orders.' },
      () => router.push('/checkout'),
    )

  if (lines.length === 0) {
    return (
      <View style={[styles.flex, { backgroundColor: t.bg }]}>
        <BigTitle title="Your cart" />
        <View style={styles.centered}>
          <EmptyBlock
            icon="cart"
            title="Your cart is empty"
            text="Discover products from local stores."
            action="Start shopping"
            onAction={() => router.navigate('/')}
          />
        </View>
      </View>
    )
  }

  return (
    <View style={[styles.flex, { backgroundColor: t.bg }]}>
      <BigTitle title="Your cart" right={<Txt color="muted" variant="small">{`${count} item${count === 1 ? '' : 's'}`}</Txt>} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {problems.length > 0 ? (
          <Notice tone="danger" icon="info">{problems.join(' ')}</Notice>
        ) : null}

        {groups.map((g) => (
          <Box key={g.vendorId} style={{ gap: 12 }}>
            <View style={styles.storeHead}>
              <Icon name="store" size={18} color={t.ink} />
              <Txt bold variant="small" numberOfLines={1} style={{ flex: 1 }}>{g.vendorName}</Txt>
              <Txt variant="small" color="muted">{formatKobo(g.subtotalKobo)}</Txt>
            </View>
            <Divider />
            {g.lines.map((l, i) => (
              <View key={lineKey(l)} style={{ gap: 12 }}>
                {i > 0 ? <Divider /> : null}
                <LineRow line={l} check={checkLine(l, fresh)} onRemove={() => setRemoving(l)} />
              </View>
            ))}
          </Box>
        ))}

        {groups.length > 1 ? (
          <Notice icon="truck" tone="info">{`${groups.length} stores, one payment. Each store delivers separately.`}</Notice>
        ) : null}
        <Notice icon="truck">Delivery is calculated for each store when you choose an address.</Notice>
      </ScrollView>

      <ActionBar inset={false}>
        <View style={styles.bar}>
          <View>
            <Txt variant="caption" color="muted">Subtotal</Txt>
            <Money label={formatKobo(total)} size={22} />
          </View>
          <Btn
            label={problems.length > 0 ? 'Review cart' : 'Checkout'}
            iconRight={problems.length > 0 ? undefined : 'arrow'}
            disabled={problems.length > 0}
            onPress={goCheckout}
            style={{ flex: 1 }}
          />
        </View>
      </ActionBar>

      <Sheet visible={removing !== null} title="Remove from cart?" onClose={() => setRemoving(null)}>
        {removing ? (
          <View style={styles.lineTop}>
            <View style={[styles.thumb, { backgroundColor: t.soft }]}>
              {removing.imageUrl ? (
                <Image source={{ uri: removing.imageUrl }} resizeMethod="resize" resizeMode="cover" style={StyleSheet.absoluteFill} />
              ) : (
                <Icon name="box" size={22} color={t.muted} />
              )}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Txt bold numberOfLines={2}>{removing.name}</Txt>
              {optionsText(removing) ? <Txt variant="caption" color="muted">{optionsText(removing)}</Txt> : null}
            </View>
          </View>
        ) : null}
        <View style={{ gap: 12 }}>
          <Btn
            label="Remove item"
            variant="danger"
            onPress={() => {
              if (removing) remove(lineKey(removing))
              setRemoving(null)
            }}
          />
          <View style={{ alignItems: 'center' }}>
            <LinkBtn label="Keep item" onPress={() => setRemoving(null)} />
          </View>
        </View>
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', paddingHorizontal: EDGE },
  content: { paddingHorizontal: EDGE, paddingTop: 4, paddingBottom: 24, gap: 14 },
  storeHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineTop: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  thumb: { width: 62, height: 62, borderRadius: 13, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  lineActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 16 },
})
