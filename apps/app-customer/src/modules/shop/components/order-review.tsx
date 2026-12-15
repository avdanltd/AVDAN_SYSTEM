import { useState, type ReactNode } from 'react'
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  ActionBar,
  Box,
  Btn,
  Divider,
  EmptyBlock,
  Field,
  Icon,
  ShimmerBlock,
  Toolbar,
  Txt,
  useDesign,
} from '@avdan/mobile'
import type { SubmitReviewsInput } from '@avdan/types'

import { useOrderReviews, useSubmitReviews } from '../hooks/use-reviews'

const EDGE = 18
const WORDS = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent']

interface Draft {
  rating: number
  comment: string
}
const EMPTY: Draft = { rating: 0, comment: '' }

function Stars({ value, label, onChange }: { value: number; label: string; onChange?: (n: number) => void }) {
  const { t } = useDesign()
  return (
    <View accessibilityRole={onChange ? 'adjustable' : 'text'} accessibilityLabel={`${label}, ${value} of 5 stars`} style={styles.stars}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Pressable
          key={n}
          disabled={!onChange}
          accessibilityRole="button"
          accessibilityLabel={`${n} ${n === 1 ? 'star' : 'stars'} for ${label}`}
          accessibilityState={{ selected: n === value }}
          onPress={() => onChange?.(n)}
          style={[styles.star, !onChange && { minWidth: 22, minHeight: 22 }]}
        >
          <Icon name="star" size={onChange ? 35 : 18} color={n <= value ? t.gold : t.line} filled={n <= value} />
        </Pressable>
      ))}
    </View>
  )
}

/**
 * "How was your order?" for a finished order. The vendor, the rider and each product can be
 * rated once; anything already rated is read-only. Eligibility comes from the server.
 */
export function OrderReview({ orderId }: { orderId: string }) {
  const { t } = useDesign()
  const router = useRouter()
  const { data, isLoading, isError, refetch } = useOrderReviews(orderId)
  const submit = useSubmitReviews(orderId)
  const [vendor, setVendor] = useState<Draft>(EMPTY)
  const [rider, setRider] = useState<Draft>(EMPTY)
  const [products, setProducts] = useState<Record<string, Draft>>({})

  const back = () => router.back()
  const shell = (body: ReactNode) => (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Review order" onBack={back} />
      {body}
    </View>
  )

  if (isLoading) {
    return shell(
      <View style={{ padding: EDGE, gap: 16 }}>
        <ShimmerBlock height={26} width="60%" />
        <ShimmerBlock height={52} radius={14} />
        <ShimmerBlock height={110} radius={14} />
      </View>,
    )
  }

  if (isError || !data) {
    return shell(
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: EDGE }}>
        <EmptyBlock icon="offline" tone="danger" title="Couldn’t load this review" text="Check your connection and try again." action="Try again" onAction={() => void refetch()} />
      </View>,
    )
  }

  if (!data.eligible) {
    return shell(
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: EDGE }}>
        <EmptyBlock icon="star" title="Reviews open after delivery" text="You can rate this order once it has ended." action="Back to order" onAction={back} />
      </View>,
    )
  }

  const draft = (id: string): Draft => products[id] ?? EMPTY
  const pending = data.products.filter((p) => !p.review)
  const vendorPending = !data.vendor
  const riderPending = !!data.rider_reviewable && !data.rider
  const nothingLeft = pending.length === 0 && !vendorPending && !riderPending

  if (submit.isSuccess && nothingLeft) {
    return shell(
      <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: EDGE }}>
        <EmptyBlock
          icon="check"
          title="Thanks for your review"
          text="Your feedback helps other customers choose a store."
          action="Back to orders"
          onAction={() => router.replace('/orders')}
        />
      </View>,
    )
  }

  const productReviews = pending
    .filter((p) => draft(p.product_id).rating > 0)
    .map((p) => ({
      product_id: p.product_id,
      rating: draft(p.product_id).rating,
      comment: draft(p.product_id).comment.trim() || null,
    }))
  const chosen: SubmitReviewsInput = {
    vendor: vendorPending && vendor.rating > 0 ? { rating: vendor.rating, comment: vendor.comment.trim() || null } : null,
    rider: riderPending && rider.rating > 0 ? { rating: rider.rating, comment: rider.comment.trim() || null } : null,
    products: productReviews,
  }
  const canSubmit = !!chosen.vendor || !!chosen.rider || productReviews.length > 0

  const rate = (label: string, value: Draft, onChange: (d: Draft) => void, placeholder: string) => (
    <View style={{ gap: 10 }}>
      <Stars value={value.rating} label={label} onChange={(rating) => onChange({ ...value, rating })} />
      {value.rating > 0 ? <Txt bold>{WORDS[value.rating]}</Txt> : null}
      {value.rating > 0 ? (
        <Field
          label="Your comment"
          placeholder={placeholder}
          value={value.comment}
          onChangeText={(comment) => onChange({ ...value, comment })}
          multiline
          maxLength={1000}
          style={{ minHeight: 64, textAlignVertical: 'top' }}
        />
      ) : null}
    </View>
  )

  const done = (label: string, rating: number, comment: string | null) => (
    <View style={{ gap: 6 }}>
      <Stars value={rating} label={label} />
      {comment ? <Txt variant="small" color="muted">{comment}</Txt> : null}
    </View>
  )

  return shell(
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Txt variant="section">{nothingLeft ? 'Your review' : 'How was your order?'}</Txt>
        {!nothingLeft ? (
          <Txt color="muted">Keep your review about the product and delivery. Leave out personal information.</Txt>
        ) : null}

        <Box style={{ gap: 12 }}>
          <Txt bold>{data.vendor_name ?? 'The store'}</Txt>
          {data.vendor
            ? done('the store', data.vendor.rating, data.vendor.comment)
            : rate(`${data.vendor_name ?? 'the store'}`, vendor, setVendor, 'How was the service and delivery? (optional)')}
        </Box>

        {data.rider_reviewable ? (
          <Box style={{ gap: 12 }}>
            <Txt bold>Your rider{data.rider_name ? ` · ${data.rider_name}` : ''}</Txt>
            {data.rider
              ? done('your rider', data.rider.rating, data.rider.comment)
              : rate(`${data.rider_name ?? 'your rider'}`, rider, setRider, 'Was the rider polite and on time? (optional)')}
          </Box>
        ) : null}

        {data.products.map((p) => (
          <Box key={p.product_id} style={{ gap: 12 }}>
            <Txt bold numberOfLines={2}>{p.product_name}</Txt>
            <Divider />
            {p.review
              ? done(p.product_name, p.review.rating, p.review.comment)
              : rate(
                  p.product_name,
                  draft(p.product_id),
                  (d) => setProducts((cur) => ({ ...cur, [p.product_id]: d })),
                  'What did you think of this product? (optional)',
                )}
          </Box>
        ))}
      </ScrollView>
      {!nothingLeft ? (
        <ActionBar>
          <Btn label="Submit review" busy={submit.isPending} busyLabel="Saving" disabled={!canSubmit} onPress={() => submit.mutate(chosen)} />
        </ActionBar>
      ) : null}
    </KeyboardAvoidingView>,
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingTop: 6, paddingBottom: 26, gap: 16 },
  stars: { flexDirection: 'row', alignItems: 'center' },
  star: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
})
