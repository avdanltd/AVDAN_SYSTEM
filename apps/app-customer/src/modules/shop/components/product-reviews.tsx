import { useState } from 'react'
import { View } from 'react-native'
import { Box, Btn, Icon, ShimmerBlock, Txt, useDesign } from '@avdan/mobile'

import { useReviews } from '../hooks/use-reviews'
import { ReportReview } from './report-review'

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const { t } = useDesign()
  return (
    <View accessible accessibilityLabel={`${value} out of 5 stars`} style={{ flexDirection: 'row', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" size={size} color={n <= Math.round(value) ? t.gold : t.line} filled />
      ))}
    </View>
  )
}

/** Average, written reviews and the report control (app stores require it for user content). */
export function ProductReviews({ productId }: { productId: string }) {
  const { t } = useDesign()
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, isFetching, refetch } = useReviews('product', productId, page)

  if (isLoading) return <ShimmerBlock height={96} radius={17} />
  if (isError || !data) {
    return (
      <View style={{ gap: 8 }}>
        <Txt color="muted">Reviews could not be loaded right now.</Txt>
        <Btn small variant="secondary" label="Try again" onPress={() => void refetch()} style={{ alignSelf: 'flex-start' }} />
      </View>
    )
  }
  const { summary } = data
  const pages = Math.max(1, Math.ceil(data.total / data.page_size))

  if (summary.count === 0) {
    return <Txt color="muted">No reviews yet. Customers can review this item after delivery.</Txt>
  }
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Txt variant="hero">{summary.average.toFixed(1)}</Txt>
        <View style={{ gap: 2 }}>
          <Stars value={summary.average} size={16} />
          <Txt variant="caption" color="muted">{`${summary.count} review${summary.count === 1 ? '' : 's'}`}</Txt>
        </View>
      </View>
      {data.items.map((r) => (
        <Box key={r.id} style={{ gap: 6, borderColor: t.line }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Stars value={r.rating} size={13} />
            <Txt bold variant="small" numberOfLines={1} style={{ flex: 1 }}>{r.reviewer_name}</Txt>
          </View>
          {r.comment ? <Txt>{r.comment}</Txt> : null}
          <Txt variant="caption" color="muted">{`Verified purchase · ${formatDate(r.created_at)}`}</Txt>
          <ReportReview reviewId={r.id} />
        </Box>
      ))}
      {pages > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Btn small variant="secondary" label="Previous" disabled={page <= 1 || isFetching} onPress={() => setPage(page - 1)} />
          <Txt variant="small" color="muted">{`${page} / ${pages}`}</Txt>
          <Btn small variant="secondary" label="Next" disabled={page >= pages || isFetching} onPress={() => setPage(page + 1)} />
        </View>
      ) : null}
    </View>
  )
}
