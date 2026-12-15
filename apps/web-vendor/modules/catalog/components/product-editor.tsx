'use client'

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Button, ConfirmDialog, Input, OptionsEditor, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, Skeleton, Switch, Textarea, cn, optionsPayload } from '@avdan/ui'
import { EmptyState, InlineError, Notice, PageHeader, Panel, formatNaira, useVendorAccount } from '@/components/ui-vendor'
import { useCategories, useCategoryCommissions } from '../hooks/use-categories'
import { useCreateProduct } from '../hooks/use-create-product'
import { useUpdateProduct } from '../hooks/use-update-product'
import { useToggleAvailability } from '../hooks/use-toggle-availability'
import {
  EDITOR_STEPS,
  availabilityChanged,
  buildCreatePayload,
  buildUpdatePayload,
  categoryIdOf,
  derived,
  draftFromProduct,
  draftPriceKobo,
  emptyDraft,
  firstErrorStep,
  isDirty,
  optionsKind,
  validateDraft,
  ERROR_STEP,
  type DraftErrors,
  type ProductDraft,
} from '../lib/product-draft'
import { reviewImpact } from '../lib/review-impact'
import { onDeal } from '../lib/staged-changes'
import { childCategories, parentCategories } from '../lib/product-status'
import type { Category, Product } from '../types'
import { CustomerPreview } from './customer-preview'
import { ImageUploadField } from './image-upload-field'
import { PriceBreakdown } from './price-breakdown'
import { ProductPerks } from './product-parts'

const PENDING_COPY = 'AVDAN is reviewing this product and its price. It goes live for customers once approved.'

function Field({ label, error, hint, htmlFor, children }: { label: string; error?: string; hint?: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="text-sm font-bold">
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

/** Loads what the editor needs, then mounts the form. A missing or foreign product id is a neutral "unavailable". */
export function ProductEditor({
  editorId,
  products,
  loading,
  loadError,
  onRetry,
  onClose,
}: {
  editorId: string
  products: Product[]
  loading: boolean
  loadError: boolean
  onRetry: () => void
  onClose: () => void
}) {
  const categories = useCategories()
  const isNew = editorId === 'new'
  const product = isNew ? undefined : products.find((p) => p.id === editorId)
  if (loading || categories.isLoading) return <Skeleton className="h-96 rounded-2xl" aria-busy="true" aria-label="Loading the editor" />
  if (loadError || categories.error) return <InlineError message="Could not load the product editor." onRetry={onRetry} />
  if (!isNew && !product)
    return (
      <EmptyState art="lock" title="This product is unavailable" message="It may have been deleted, or it is not part of your store." action={{ label: 'Back to products', onClick: onClose }} />
    )
  return <EditorForm key={editorId} product={product} categories={categories.data ?? []} onClose={onClose} />
}

function EditorForm({ product, categories, onClose }: { product?: Product; categories: Category[]; onClose: () => void }) {
  const account = useVendorAccount()
  const { data: commissions = [] } = useCategoryCommissions()
  const create = useCreateProduct()
  const update = useUpdateProduct()
  const toggle = useToggleAvailability()

  const initial = useMemo(() => (product ? draftFromProduct(product, categories) : emptyDraft()), [product, categories])
  const [draft, setDraft] = useState<ProductDraft>(initial)
  const [step, setStep] = useState(0)
  const [showErrors, setShowErrors] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [done, setDone] = useState<null | 'review' | 'saved' | 'unchanged'>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)

  const dirty = isDirty(draft, initial)
  useEffect(() => {
    if (!dirty || done) return
    const warn = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty, done])

  const set = useCallback(<K extends keyof ProductDraft>(key: K, value: ProductDraft[K]) => setDraft((d) => ({ ...d, [key]: value })), [])
  const errors = useMemo(() => validateDraft(draft, categories), [draft, categories])
  const shown: DraftErrors = showErrors ? errors : {}
  const info = derived(draft)
  const priceKobo = draftPriceKobo(draft)
  const kind = optionsKind(categories, draft)
  const children = draft.parentId ? childCategories(categories, draft.parentId) : []
  const categoryId = categoryIdOf(draft)
  const percent =
    commissions.find((c) => c.category_id === categoryId)?.percent ?? commissions.find((c) => c.category_id === draft.parentId)?.percent

  const payload = optionsPayload(draft.options)
  const impact = reviewImpact(product, {
    name: draft.name.trim(),
    description: draft.description.trim(),
    image_urls: draft.imageUrls,
    pricing_model: draft.pricingModel,
    price_kobo: priceKobo ?? product?.price_kobo ?? 0,
    size_prices: payload.size_prices ?? {},
  })
  const mustAcknowledge = Boolean(product) && impact.needsReview && impact.wasLive
  const readOnly = account.isReadOnly

  const leave = () => (dirty && !done ? setConfirmLeave(true) : onClose())
  const stepHasError = (i: number) => (Object.keys(errors) as (keyof DraftErrors)[]).some((k) => ERROR_STEP[k] === i)

  function next() {
    if (stepHasError(step)) {
      setShowErrors(true)
      return
    }
    setStep((s) => Math.min(s + 1, EDITOR_STEPS.length - 1))
  }

  async function save() {
    if (Object.keys(errors).length > 0) {
      setShowErrors(true)
      setStep(firstErrorStep(errors))
      return
    }
    if (uploading || (mustAcknowledge && !acknowledged)) return
    setSaving(true)
    setSaveError(null)
    try {
      if (!product) {
        const body = buildCreatePayload(draft)
        if (!body) return
        const created = await create.mutateAsync(body)
        if (!draft.available) await toggle.mutateAsync({ id: created.id, available: false }).catch(() => undefined)
        setDone('review')
      } else {
        const body = buildUpdatePayload(draft, product)
        if (!body) return
        const hasEdits = Object.keys(body).length > 0
        if (hasEdits || product.approval_status === 'REJECTED') await update.mutateAsync({ id: product.id, data: body })
        if (availabilityChanged(draft, product)) await toggle.mutateAsync({ id: product.id, available: draft.available })
        setDone(impact.needsReview ? 'review' : hasEdits || availabilityChanged(draft, product) ? 'saved' : 'unchanged')
      }
    } catch (e) {
      setSaveError(e instanceof Error && e.message ? e.message : 'Could not save the product.')
    } finally {
      setSaving(false)
    }
  }

  if (done) {
    return (
      <EmptyState
        art="review"
        title={done === 'review' ? 'Sent for approval' : done === 'saved' ? 'Changes saved' : 'Nothing to save'}
        message={done === 'review' ? PENDING_COPY : done === 'saved' ? 'Your changes are live for customers.' : 'You did not change anything.'}
        action={{ label: 'Back to products', onClick: onClose }}
      />
    )
  }

  const heading = !product ? 'Add product' : product.approval_status === 'REJECTED' ? 'Resubmit product' : 'Edit product'
  const optionLabels = [...Object.keys(draft.options.rows).filter((k) => k), ...draft.options.colors]
  const primaryLabel =
    step < EDITOR_STEPS.length - 1
      ? 'Continue'
      : saving
        ? 'Saving…'
        : !product
          ? 'Submit for review'
          : impact.needsReview
            ? 'Save and send for review'
            : 'Save changes'

  return (
    <div className="space-y-5">
      <button type="button" onClick={leave} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary">
        <ArrowLeft className="h-4 w-4" aria-hidden /> Products
      </button>
      <PageHeader title={heading} description={`Step ${step + 1} of ${EDITOR_STEPS.length} · ${EDITOR_STEPS[step]}`} />

      <nav aria-label="Editor steps" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {EDITOR_STEPS.map((t, i) => (
          <button
            key={t}
            type="button"
            onClick={() => setStep(i)}
            aria-current={i === step ? 'step' : undefined}
            className={cn(
              'min-h-11 shrink-0 rounded-full border px-4 text-sm font-medium',
              i === step ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card',
              showErrors && stepHasError(i) && i !== step && 'border-destructive text-destructive',
            )}
          >
            {i + 1} · {t}
            {showErrors && stepHasError(i) && <span className="sr-only"> (needs attention)</span>}
          </button>
        ))}
      </nav>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <Panel>
          <form
            className="space-y-4"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              if (step < EDITOR_STEPS.length - 1) next()
              else void save()
            }}
          >
            <h2 className="text-xl font-bold">{EDITOR_STEPS[step]}</h2>

            {product?.approval_status === 'REJECTED' && (
              <Notice tone="gold">
                <b>Rejected{product.rejection_reason ? `: ${product.rejection_reason}` : '.'}</b> Fix it and save to send it to AVDAN again.
              </Notice>
            )}
            {product && product.approval_status === 'APPROVED' && (
              <Notice tone="gold">Changing the name, description, photos or price hides this product until AVDAN approves it again.</Notice>
            )}
            {product && <ProductPerks product={product} />}

            {step === 0 && (
              <>
                <Field label="Product name" error={shown.name} htmlFor="p-name">
                  <Input id="p-name" className="h-11" value={draft.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Everyday running shoes" maxLength={255} aria-invalid={Boolean(shown.name)} />
                </Field>
                <Field label="Category" error={shown.category}>
                  <Select
                    value={draft.parentId}
                    onValueChange={(v) => setDraft((d) => ({ ...d, parentId: v, childId: '' }))}
                  >
                    <SelectTrigger className="h-11" aria-label="Category" aria-invalid={Boolean(shown.category)}>
                      <SelectValue placeholder="Choose a category" />
                    </SelectTrigger>
                    <SelectContent>
                      {parentCategories(categories).map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                {children.length > 0 && (
                  <Field label="Subcategory" error={shown.subcategory}>
                    <Select value={draft.childId} onValueChange={(v) => set('childId', v)}>
                      <SelectTrigger className="h-11" aria-label="Subcategory" aria-invalid={Boolean(shown.subcategory)}>
                        <SelectValue placeholder="Choose a subcategory" />
                      </SelectTrigger>
                      <SelectContent>
                        {children.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                )}
                <Field label="Description (optional)" htmlFor="p-desc" hint="Materials, features and what is included.">
                  <Textarea id="p-desc" rows={4} value={draft.description} onChange={(e) => set('description', e.target.value)} />
                </Field>
              </>
            )}

            {step === 1 && (
              <>
                <p className="text-sm text-muted-foreground">
                  Skip this step if the product has one price and one stock figure. Add sizes, units or colours to price and count each separately.
                </p>
                <OptionsEditor kind={kind} value={draft.options} onChange={(options) => set('options', options)} />
                {shown.options && (
                  <p role="alert" className="text-sm font-medium text-destructive">
                    {shown.options}
                  </p>
                )}
              </>
            )}

            {step === 2 && (
              <>
                <p className="text-sm text-muted-foreground">
                  Product photos · {draft.imageUrls.length} of 3. JPEG, PNG or WebP up to 8 MB each. The first is the main photo.
                </p>
                <ImageUploadField value={draft.imageUrls} onChange={(urls) => set('imageUrls', urls)} onBusyChange={setUploading} />
                {uploading && <p role="status" className="text-sm text-muted-foreground">Uploading photo… you can continue once it finishes.</p>}
                {shown.images && <p role="alert" className="text-sm font-medium text-destructive">{shown.images}</p>}
              </>
            )}

            {step === 3 && (
              <>
                <div className="flex flex-wrap gap-2" role="group" aria-label="Pricing model">
                  {(['MARKUP', 'COMMISSION'] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={draft.pricingModel === m}
                      onClick={() => set('pricingModel', m)}
                      className={cn('min-h-11 rounded-full border px-4 text-sm font-medium', draft.pricingModel === m ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card')}
                    >
                      {m === 'MARKUP' ? 'Markup' : 'Commission'}
                    </button>
                  ))}
                </div>
                <p className="text-sm text-muted-foreground">
                  {draft.pricingModel === 'COMMISSION'
                    ? 'You set what the customer pays. AVDAN deducts the category commission.'
                    : 'You set how much you receive. AVDAN sets the customer price after review.'}
                </p>
                {info.pricedBySize ? (
                  <Notice tone="blue" action={<Button type="button" variant="ghost" className="min-h-11" onClick={() => setStep(1)}>Edit options</Button>}>
                    Your prices and stock come from Options. The lowest price ({priceKobo === null ? '—' : formatNaira(priceKobo)}) shows first.
                  </Notice>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label={draft.pricingModel === 'COMMISSION' ? 'Customer price (₦)' : 'You receive (₦)'} error={shown.price} htmlFor="p-price">
                      <Input id="p-price" className="h-11" inputMode="decimal" value={draft.price} onChange={(e) => set('price', e.target.value)} placeholder="0" aria-invalid={Boolean(shown.price)} />
                    </Field>
                    {!info.counted && (
                      <Field label="Units in stock" error={shown.stock} htmlFor="p-stock">
                        <Input id="p-stock" className="h-11" inputMode="numeric" value={draft.stock} onChange={(e) => set('stock', e.target.value)} placeholder="0" aria-invalid={Boolean(shown.stock)} />
                      </Field>
                    )}
                  </div>
                )}
                {info.counted && !info.pricedBySize && (
                  <p className="text-sm text-muted-foreground">Stock comes from Options: {info.stockTotal} units in total.</p>
                )}
                <PriceBreakdown model={draft.pricingModel} priceKobo={priceKobo} percent={percent} product={product && product.category_id === categoryId ? product : undefined} />
                {product && onDeal(product) && draft.pricingModel === 'COMMISSION' && (
                  <Notice tone="gold">Changing this commission price removes the platform deal.</Notice>
                )}
                <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
                  <Switch checked={draft.available} onCheckedChange={(v) => set('available', v)} aria-label="Available for purchase" />
                  Available for purchase
                </label>
              </>
            )}

            {step === 4 && (
              <>
                <h3 className="text-base font-bold">Ready for review</h3>
                <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                  <div><dt className="text-muted-foreground">Name</dt><dd className="font-medium">{draft.name.trim() || '—'}</dd></div>
                  <div><dt className="text-muted-foreground">Category</dt><dd className="font-medium">{[categories.find((c) => c.id === draft.parentId)?.name, categories.find((c) => c.id === draft.childId)?.name].filter(Boolean).join(' › ') || '—'}</dd></div>
                  <div><dt className="text-muted-foreground">Units</dt><dd className="tnum font-medium">{info.counted ? info.stockTotal : draft.stock || '—'}</dd></div>
                  <div><dt className="text-muted-foreground">Photos</dt><dd className="font-medium">{draft.imageUrls.length} of 3</dd></div>
                  <div><dt className="text-muted-foreground">Availability</dt><dd className="font-medium">{draft.available ? 'Active' : 'Hidden'}</dd></div>
                  <div><dt className="text-muted-foreground">{info.pricedBySize ? 'Lowest price' : 'Price'}</dt><dd className="tnum font-medium">{priceKobo === null ? '—' : formatNaira(priceKobo)}</dd></div>
                </dl>
                <PriceBreakdown model={draft.pricingModel} priceKobo={priceKobo} percent={percent} product={product && product.category_id === categoryId ? product : undefined} />
                {Object.keys(errors).length > 0 && (
                  <Notice tone="red" urgent>
                    Some details need fixing before this can be saved:{' '}
                    {Object.values(errors).join(' ')}
                  </Notice>
                )}
                {!product && <Notice tone="blue">{PENDING_COPY}</Notice>}
                {product && impact.needsReview && (
                  <Notice tone="gold" urgent={mustAcknowledge}>
                    <b>{impact.wasLive ? 'This live product will be hidden from customers until AVDAN approves it again.' : 'This will be sent to AVDAN for review.'}</b>
                    {impact.reasons.map((r) => (
                      <span key={r} className="mt-1 block">{r}</span>
                    ))}
                    {impact.losesDeal && <span className="mt-1 block">Repricing also removes its platform deal.</span>}
                  </Notice>
                )}
                {product && !impact.needsReview && <Notice tone="green">These changes do not need approval. They go live as soon as you save.</Notice>}
                {mustAcknowledge && (
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm">
                    <input type="checkbox" className="mt-1 h-5 w-5" checked={acknowledged} onChange={(e) => setAcknowledged(e.target.checked)} />
                    <span>I understand this product will be hidden until it is approved again.</span>
                  </label>
                )}
                <div className="lg:hidden">
                  <CustomerPreview name={draft.name} description={draft.description} imageUrls={draft.imageUrls} priceKobo={priceKobo} model={draft.pricingModel} options={optionLabels} product={product} />
                </div>
              </>
            )}

            {saveError && (
              <Notice tone="red" urgent>
                Could not save the product. Your changes are still here. {saveError}
              </Notice>
            )}
            {readOnly && <Notice tone="gold">Your store is suspended, so changes cannot be saved.</Notice>}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
              <Button type="button" variant="outline" className="min-h-11" onClick={step === 0 ? leave : () => setStep(step - 1)}>
                {step === 0 ? 'Cancel' : 'Back'}
              </Button>
              <Button
                type="submit"
                className="min-h-11"
                disabled={saving || readOnly || (step === EDITOR_STEPS.length - 1 && (uploading || (mustAcknowledge && !acknowledged)))}
              >
                {primaryLabel}
                {step < EDITOR_STEPS.length - 1 && <ArrowRight className="ml-2 h-4 w-4" aria-hidden />}
              </Button>
            </div>
          </form>
        </Panel>

        <aside className="hidden space-y-3 lg:block" aria-label="Preview">
          <div className="sticky top-4 space-y-3">
            <h3 className="text-base font-bold">Customer preview</h3>
            <CustomerPreview name={draft.name} description={draft.description} imageUrls={draft.imageUrls} priceKobo={priceKobo} model={draft.pricingModel} options={optionLabels} product={product} />
          </div>
        </aside>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title="Discard your changes?"
        description="You have unsaved changes to this product. They will be lost if you leave."
        confirmLabel="Discard changes"
        destructive
        onConfirm={() => {
          setConfirmLeave(false)
          onClose()
        }}
      />
    </div>
  )
}
