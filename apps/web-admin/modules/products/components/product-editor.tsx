'use client'

import { useEffect, useState } from 'react'
import { ArrowLeft } from 'lucide-react'
import {
  Button,
  FilterSelect,
  InlineError,
  Input,
  Label,
  Notice,
  PageHeader,
  Panel,
  RecordStatusPill,
  formatNaira,
  koboToNairaText,
  nairaTextToKobo,
} from '@avdan/ui'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useReviewProduct } from '../hooks/use-review-product'
import { PRODUCT_STATUS_LABELS } from '../status'
import type { AdminProduct } from '../types'
import { OptionPricingTable, cheapestOption, hasOptions, initialOverrides, overridePayload, priceOptions } from './option-pricing'
import { ProductDetails } from './product-details'
import { RejectProductDialog } from './reject-product-dialog'

interface ProductEditorProps {
  product: AdminProduct
  onBack: () => void
  /** The server changed the product while it is open (a new category can change commission). */
  onChanged: (product: AdminProduct) => void
}

/** Review, price and approve (or re-price) one product. Support sees it read-only. */
export function ProductEditor({ product, onBack, onChanged }: ProductEditorProps) {
  const isAdmin = useCan('products:edit')
  const { approve } = useReviewProduct()
  const commission = product.pricing_model === 'COMMISSION'
  const live = product.approval_status === 'APPROVED'
  // Open at the top, not wherever the list had been scrolled to.
  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [])

  // Start from the price before any discount (the vendor's own, for a new product), and keep
  // an existing discount ticked and filled in so it can be edited or removed.
  const listedText = koboToNairaText(product.compare_at_price_kobo ?? product.price_kobo)
  const [priceText, setPriceText] = useState(listedText)
  // A commission product's price is the vendor's, so it always follows the server.
  const priceInput = commission ? listedText : priceText
  const [discountOn, setDiscountOn] = useState(product.discount_type !== null)
  const [discountType, setDiscountType] = useState<'FIXED' | 'PERCENT'>(product.discount_type ?? 'PERCENT')
  const [discountInput, setDiscountInput] = useState(() =>
    product.discount_value === null
      ? ''
      : product.discount_type === 'FIXED'
        ? koboToNairaText(product.discount_value)
        : String(product.discount_value),
  )
  const [specialFeeInput, setSpecialFeeInput] = useState(
    product.special_delivery_fee_kobo ? koboToNairaText(product.special_delivery_fee_kobo) : '',
  )
  // Products priced per size: shown prices typed over the shared markup, by size (naira text).
  const [overrides, setOverrides] = useState<Record<string, string>>(() => initialOverrides(product))
  const [rejecting, setRejecting] = useState(false)

  const shownKobo = nairaTextToKobo(priceInput) ?? NaN
  const priceValid = Number.isFinite(shownKobo) && shownKobo >= product.vendor_price_kobo

  // Discount: fixed is entered in naira, percentage as a whole number.
  const discountValue =
    discountType === 'FIXED' ? (nairaTextToKobo(discountInput) ?? NaN) : Number(discountInput)
  // The API only takes whole percentages: say so rather than quietly rounding what was typed.
  const fractionalPercent =
    discountOn && discountType === 'PERCENT' && Number.isFinite(discountValue) && !Number.isInteger(discountValue)
  const discountEntered = discountOn && Number.isFinite(discountValue) && discountValue > 0
  const discountedKobo = !priceValid
    ? shownKobo
    : !discountEntered
      ? shownKobo
      : discountType === 'PERCENT'
        ? shownKobo - Math.floor((shownKobo * discountValue) / 100)
        : shownKobo - discountValue
  // The vendor is paid in full whatever the discount, so the customer's price can't go below it.
  const maxDiscountKobo = shownKobo - product.vendor_price_kobo
  const discountValid =
    !discountOn ||
    (discountEntered && !fractionalPercent && (discountType !== 'PERCENT' || discountValue < 100) && discountedKobo >= product.vendor_price_kobo)
  // Optional extra delivery charge per unit (naira), blank = none.
  const specialFeeKobo = specialFeeInput.trim() === '' ? 0 : (nairaTextToKobo(specialFeeInput) ?? NaN)
  const specialFeeValid = Number.isFinite(specialFeeKobo) && specialFeeKobo >= 0
  const optionRows = hasOptions(product)
    ? priceOptions(product, shownKobo, overrides, { on: discountOn && discountEntered && !fractionalPercent, type: discountType, value: discountValue })
    : []
  const optionsValid = optionRows.every((r) => r.valid)
  const canSubmit = priceValid && discountValid && specialFeeValid && optionsValid
  const discountApplied = discountOn && discountEntered && discountValid
  // Sized products are saved from each size's own price, so preview the cheapest size's figures.
  const cheapest = cheapestOption(optionRows)
  const preview =
    optionRows.length === 0
      ? priceValid
        ? { vendor: product.vendor_price_kobo, shown: shownKobo, final: discountApplied ? discountedKobo : shownKobo }
        : null
      : priceValid && cheapest
        ? { vendor: cheapest.vendor, shown: cheapest.shown, final: discountApplied && optionsValid ? cheapest.final : cheapest.shown }
        : null
  // A product that isn't live has no price yet for Support to look at.
  const showPreview = isAdmin || live

  function submitApprove() {
    if (!canSubmit) return
    approve.mutate(
      {
        id: product.id,
        body: {
          price_kobo: shownKobo,
          special_delivery_fee_kobo: specialFeeKobo,
          ...(optionRows.length > 0 ? { option_prices: overridePayload(product, shownKobo, overrides) } : {}),
          ...(discountOn ? { discount_type: discountType, discount_value: discountValue } : {}),
        },
      },
      { onSuccess: onBack },
    )
  }

  return (
    <div className="flex min-w-0 flex-col gap-[18px]">
      <div>
        <Button variant="ghost" className="-ml-3 min-h-11 text-info" onClick={onBack}>
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Back to products
        </Button>
        <PageHeader
          className="mb-0"
          title={!isAdmin ? 'Product details' : live ? 'Edit listing' : 'Review product'}
          description={`${product.name} · ${product.vendor_name}`}
          actions={<RecordStatusPill status={product.approval_status} label={PRODUCT_STATUS_LABELS[product.approval_status]} />}
        />
      </div>
      <ReadOnlyNotice permission="products:edit">You can view this listing. Approvals and price changes need an administrator.</ReadOnlyNotice>
      {product.approval_status === 'REJECTED' && product.rejection_reason && (
        <Notice tone="red">
          <strong>Rejected:</strong> {product.rejection_reason}
        </Notice>
      )}

      <div className="grid min-w-0 items-start gap-[18px] lg:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-[18px]">
          <ProductDetails product={product} readOnly={!isAdmin} onCategorySaved={onChanged} />

          {showPreview && (
            <Panel className="space-y-4">
              <h2 className="text-base font-bold">Price and earnings</h2>
              {commission ? (
                <p className="text-sm">
                  <span className="font-bold">Commission product ({product.commission_percent}%).</span> The vendor set
                  the selling price, so it can&apos;t be changed here. The vendor receives{' '}
                  <span className="tnum font-bold">{formatNaira(product.vendor_price_kobo)}</span>; a discount comes out
                  of AVDAN&apos;s share.
                </p>
              ) : (
                <p className="text-sm">
                  Vendor price: <span className="tnum font-bold">{formatNaira(product.vendor_price_kobo)}</span>
                </p>
              )}
              <fieldset disabled={!isAdmin} className="min-w-0 space-y-4">
                <div className="space-y-1.5">
                  <Label htmlFor="shown-price">
                    {optionRows.length > 0 ? 'Price customers will see for the cheapest size (₦)' : 'Price customers will see (₦)'}
                  </Label>
                  <Input
                    id="shown-price"
                    className="h-11"
                    readOnly={commission}
                    type="number"
                    inputMode="decimal"
                    min={product.vendor_price_kobo / 100}
                    step="0.01"
                    aria-invalid={!priceValid}
                    value={priceInput}
                    onChange={(e) => setPriceText(e.target.value)}
                  />
                  {!priceValid && (
                    <p role="alert" className="text-sm text-destructive">
                      Must be at least {formatNaira(product.vendor_price_kobo)}
                    </p>
                  )}
                </div>

                <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium">
                  <input type="checkbox" className="h-4 w-4 accent-info" checked={discountOn} onChange={(e) => setDiscountOn(e.target.checked)} />
                  Add a discount (paid for by the platform)
                </label>

                {discountOn && (
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <span aria-hidden className="block text-sm font-medium">Discount method</span>
                      <FilterSelect
                        label="Discount method"
                        className="w-full"
                        value={discountType}
                        onChange={(v) => {
                          setDiscountType(v)
                          setDiscountInput('')
                        }}
                        options={[
                          { value: 'PERCENT', label: 'Percentage (%)' },
                          { value: 'FIXED', label: 'Fixed amount (₦)' },
                        ]}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="discount-value">{discountType === 'PERCENT' ? 'Percent off' : 'Naira off'}</Label>
                      <Input
                        id="discount-value"
                        className="h-11"
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step={discountType === 'PERCENT' ? '1' : '0.01'}
                        value={discountInput}
                        onChange={(e) => setDiscountInput(e.target.value)}
                      />
                    </div>
                  </div>
                )}
                {discountOn && discountEntered && !discountValid && priceValid && (
                  <p role="alert" className="text-sm text-destructive">
                    {fractionalPercent
                      ? 'Enter a whole number for the percentage, for example 12 or 13.'
                      : discountType === 'PERCENT' && discountValue >= 100
                      ? 'A percentage discount must be below 100%.'
                      : `Too large: the vendor must still be paid ${formatNaira(product.vendor_price_kobo)}. The biggest discount here is ${formatNaira(maxDiscountKobo)}.`}
                  </p>
                )}
              </fieldset>
            </Panel>
          )}

          {showPreview && optionRows.length > 0 && (
            <Panel>
              <fieldset disabled={!isAdmin} className="min-w-0">
                <OptionPricingTable
                  product={product}
                  rows={optionRows}
                  overrides={overrides}
                  onOverride={(label, value) => setOverrides((prev) => ({ ...prev, [label]: value }))}
                  discountOn={discountOn && discountEntered && !fractionalPercent}
                />
              </fieldset>
            </Panel>
          )}

          {isAdmin ? (
            <Panel className="space-y-1.5">
              <h2 className="mb-2 text-base font-bold">Delivery</h2>
              <Label htmlFor="special-fee">Special delivery fee per unit (₦), optional</Label>
              <Input
                id="special-fee"
                className="h-11"
                type="number"
                inputMode="decimal"
                min={0}
                step="0.01"
                placeholder="0"
                value={specialFeeInput}
                onChange={(e) => setSpecialFeeInput(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                For bulky or awkward products. Added to the normal delivery fee for every unit ordered; it doesn&apos;t
                change how the normal fee is worked out.
              </p>
              {!specialFeeValid && <p role="alert" className="text-sm text-destructive">Enter 0 or more.</p>}
            </Panel>
          ) : (
            <Panel className="flex justify-between gap-3 text-sm">
              <span className="text-muted-foreground">Special delivery fee per unit</span>
              <span className="tnum font-bold">{formatNaira(product.special_delivery_fee_kobo)}</span>
            </Panel>
          )}
        </div>

        <aside className="min-w-0 lg:sticky lg:top-20">
          <Panel className="space-y-3">
            <h2 className="text-base font-bold">Price preview</h2>
            {optionRows.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {showPreview && preview && cheapest
                  ? `For ${cheapest.label}, the cheapest to customers.`
                  : 'For the cheapest size.'}
              </p>
            )}
            <dl className="tnum space-y-2 text-sm">
              <PreviewRow label="Vendor receives" value={formatNaira(preview?.vendor ?? product.vendor_price_kobo)} />
              <PreviewRow label="Shown price" value={showPreview && preview ? formatNaira(preview.shown) : 'Not set'} />
              {showPreview && preview && (
                <>
                  <PreviewRow label="Discount" value={formatNaira(preview.shown - preview.final)} />
                  <PreviewRow label="Customer pays" value={formatNaira(preview.final)} strong />
                  <PreviewRow label="Platform gain" value={`${formatNaira(preview.final - preview.vendor)} per unit`} strong />
                </>
              )}
            </dl>
            {isAdmin && !canSubmit && (
              <Notice tone="red">Resolve the pricing error before {live ? 'saving' : 'approval'}.</Notice>
            )}
            {approve.error && <InlineError message={approve.error.message} />}
            {isAdmin && (
              <div className="flex flex-col gap-2">
                <Button className="min-h-11" disabled={!canSubmit || approve.isPending} onClick={submitApprove}>
                  {approve.isPending ? (live ? 'Saving…' : 'Approving…') : live ? 'Save price' : 'Approve & go live'}
                </Button>
                {product.approval_status !== 'REJECTED' && (
                  <Button variant="outline" className="min-h-11 text-destructive" disabled={approve.isPending} onClick={() => setRejecting(true)}>
                    Reject product
                  </Button>
                )}
                <Button variant="ghost" className="min-h-11" disabled={approve.isPending} onClick={onBack}>
                  Cancel
                </Button>
              </div>
            )}
          </Panel>
        </aside>
      </div>

      <RejectProductDialog product={rejecting ? product : null} onClose={() => setRejecting(false)} onRejected={onBack} />
    </div>
  )
}

function PreviewRow({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className={strong ? 'text-base font-bold' : 'font-medium'}>{value}</dd>
    </div>
  )
}
