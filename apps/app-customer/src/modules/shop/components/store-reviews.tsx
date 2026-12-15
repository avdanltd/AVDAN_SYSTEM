import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useMutation } from '@tanstack/react-query'
import { Box, Btn, Chip, EmptyBlock, Icon, ShimmerBlock, SquareBtn, Sheet, Toolbar, Txt, designLayout, toast, useDesign } from '@avdan/mobile'

import { LoadFailed, useGoBack } from '@/components/catalog'
import { useReviews } from '../hooks/use-reviews'
import { shopService } from '../services/shop.service'

const EDGE = designLayout.edge

const REASONS = [
  { value: 'spam', label: 'Spam or advertising' },
  { value: 'offensive', label: 'Offensive or abusive' },
  { value: 'false', label: 'Unrelated to this store' },
  { value: 'other', label: 'Something else' },
]

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const { t } = useDesign()
  return (
    <View style={{ flexDirection: 'row', gap: 1 }} accessible accessibilityLabel={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Icon key={n} name="star" size={size} color={n <= Math.round(value) ? t.gold : t.line} filled />
      ))}
    </View>
  )
}

/** Report one review. Kept on the same endpoint and reasons as before (required for user-written content). */
function ReportSheet({ reviewId, onClose }: { reviewId: string | null; onClose: () => void }) {
  const [reason, setReason] = useState('spam')
  const { mutate, isPending } = useMutation({
    mutationFn: (id: string) => shopService.reportReview(id, reason),
    onSuccess: (r) => {
      toast.success('Reported', r.message)
      onClose()
    },
    onError: (e: Error) => toast.error('Could not report', e.message),
  })
  return (
    <Sheet visible={reviewId !== null} title="Report review" onClose={onClose}>
      <View style={{ gap: 14 }}>
        <Txt>Why are you reporting this review?</Txt>
        <View style={styles.wrap}>
          {REASONS.map((r) => (
            <Chip key={r.value} label={r.label} selected={reason === r.value} onPress={() => setReason(r.value)} />
          ))}
        </View>
        <Btn label="Submit report" busy={isPending} busyLabel="Sending report" onPress={() => reviewId && mutate(reviewId)} />
      </View>
    </Sheet>
  )
}

/** Average, the 5 to 1 breakdown and the written reviews for one store. */
export function StoreReviews({ vendorId, name }: { vendorId: string; name?: string }) {
  const { t } = useDesign()
  const goBack = useGoBack()
  const [page, setPage] = useState(1)
  const [reporting, setReporting] = useState<string | null>(null)
  const { data, isLoading, isError, isFetching, refetch } = useReviews('vendor', vendorId, page)
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Store reviews" onBack={goBack} />
      {isLoading ? (
        <View style={{ paddingHorizontal: EDGE, gap: 14 }} accessibilityLabel="Loading reviews">
          <ShimmerBlock height={110} radius={18} />
          <ShimmerBlock height={90} radius={18} />
        </View>
      ) : isError || !data ? (
        <LoadFailed what="reviews" onRetry={() => void refetch()} />
      ) : data.summary.count === 0 ? (
        <EmptyBlock icon="star" title="No reviews yet" text="Customers can review this store after delivery." action="Back to store" onAction={goBack} />
      ) : (
        <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
          {name ? <Txt variant="section" accessibilityRole="header">{name}</Txt> : null}
          <View style={[styles.summary, { backgroundColor: t.faint }]}>
            <View style={{ width: '35%', alignItems: 'center', gap: 3 }}>
              <Txt variant="largeTitle">{data.summary.average.toFixed(1)}</Txt>
              <Stars value={data.summary.average} />
              <Txt variant="caption" color="muted">{data.summary.count} {data.summary.count === 1 ? 'review' : 'reviews'}</Txt>
            </View>
            <View style={{ flex: 1, gap: 5 }}>
              {[5, 4, 3, 2, 1].map((n) => {
                const count = data.summary.distribution[String(n)] ?? 0
                return (
                  <View key={n} style={styles.barRow} accessible accessibilityLabel={`${n} star: ${count}`}>
                    <Txt variant="caption" style={{ width: 10 }}>{n}</Txt>
                    <View style={[styles.track, { backgroundColor: t.line }]}>
                      <View style={{ height: 6, borderRadius: 9, backgroundColor: t.gold, width: `${(count / data.summary.count) * 100}%` }} />
                    </View>
                    <Txt variant="caption" color="muted" style={{ width: 22, textAlign: 'right' }}>{count}</Txt>
                  </View>
                )
              })}
            </View>
          </View>

          {data.items.map((r) => (
            <Box key={r.id}>
              <View style={{ gap: 8 }}>
                <View style={styles.reviewHead}>
                  <View style={{ flex: 1, gap: 3 }}>
                    <Txt bold>{r.reviewer_name}</Txt>
                    <Stars value={r.rating} />
                  </View>
                  <SquareBtn icon="flag" label="Report this review" size={19} onPress={() => setReporting(r.id)} />
                </View>
                {r.comment ? <Txt>{r.comment}</Txt> : null}
                <Txt variant="caption" color="muted">{formatDate(r.created_at)} · Verified purchase</Txt>
              </View>
            </Box>
          ))}

          {pages > 1 ? (
            <View style={styles.pager}>
              <Btn label="Previous" variant="secondary" small disabled={page <= 1 || isFetching} onPress={() => setPage(page - 1)} />
              <Txt variant="small" color="muted">{page} / {pages}</Txt>
              <Btn label="Next" variant="secondary" small disabled={page >= pages || isFetching} onPress={() => setPage(page + 1)} />
            </View>
          ) : null}
        </ScrollView>
      )}
      <ReportSheet key={reporting ?? 'closed'} reviewId={reporting} onClose={() => setReporting(null)} />
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingBottom: 32, gap: 14 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, padding: 16 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  track: { flex: 1, height: 6, borderRadius: 9, overflow: 'hidden' },
  reviewHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
})
