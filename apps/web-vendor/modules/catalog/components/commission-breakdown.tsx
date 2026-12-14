const naira = (kobo: number) =>
  `₦${(kobo / 100).toLocaleString('en-NG', { maximumFractionDigits: 2 })}`

/** What a commission sale pays out, shown before the vendor saves. */
export function CommissionBreakdown({ priceKobo, percent }: { priceKobo: number; percent: number | null }) {
  if (percent === null) {
    return <p className="text-sm text-muted-foreground">Choose a category to see the commission.</p>
  }
  // The same rounding as the API: AVDAN's cut is rounded down to the kobo.
  const cut = Math.floor((priceKobo * percent) / 100)
  return (
    <div className="rounded-lg border border-border bg-secondary/50 p-3 text-sm" aria-live="polite">
      <dl className="space-y-1">
        <div className="flex justify-between">
          <dt>Customer pays</dt>
          <dd className="font-medium tabular-nums">{naira(priceKobo)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>You receive ({100 - percent}%)</dt>
          <dd className="font-semibold tabular-nums text-success">{naira(priceKobo - cut)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>AVDAN takes ({percent}%)</dt>
          <dd className="tabular-nums">{naira(cut)}</dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">
        The set commission for this category is {percent}%. AVDAN reviews the product before customers see it.
      </p>
    </div>
  )
}
