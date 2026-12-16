import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native'
import { useNavigation, usePreventRemove, useRouter } from 'expo-router'
import {
  ActionBar,
  Box,
  Btn,
  EmptyBlock,
  Field,
  Icon,
  Money,
  Notice,
  Pill,
  Sheet,
  ShimmerBlock,
  Toolbar,
  Txt,
  formatKobo,
  hasOptions,
  useDesign,
  type OptionsKind,
} from '@avdan/mobile'

import {
  useCategories,
  useCategoryCommissions,
  useCreateProduct,
  useDeleteProduct,
  useUpdateProduct,
  useVendorProfile,
} from '../hooks/use-vendor'
import {
  ERROR_STEP,
  STEPS,
  buildCreatePayload,
  buildUpdatePayload,
  derived,
  draftFromProduct,
  draftPriceKobo,
  emptyDraft,
  firstErrorStep,
  isDirty,
  optionsKind,
  reviewImpact,
  validateDraft,
  type DraftErrors,
  type ProductDraft,
} from '../lib/product-draft'
import { categoryOptions, listingBadge, onPlatformDeal } from '../lib/product-status'
import type { Category, Product } from '../types'
import { CommissionBreakdown } from './commission-breakdown'
import { EditSheet } from './edit-sheet'
import { ImagePickerField } from './image-picker-field'
import { ProductOptions } from './product-options'
import { useOnline } from './product-parts'

interface Props {
  /** Omit to create a new product. */
  productId?: string
}

/** Loads what the form needs, then hands over to the editor so its state starts from real data. */
export function ProductForm({ productId }: Props) {
  const router = useRouter()
  const { t } = useDesign()
  const online = useOnline()
  const profileQ = useVendorProfile()
  const categoriesQ = useCategories()
  const existing = useMemo(
    () => (productId ? profileQ.data?.products?.find((p) => p.id === productId) : undefined),
    [profileQ.data, productId],
  )

  const loading = (productId ? profileQ.isLoading : false) || categoriesQ.isLoading
  const failed = (productId ? profileQ.isError && !profileQ.data : false) || (categoriesQ.isError && !categoriesQ.data)

  let body: ReactNode
  if (loading) {
    body = (
      <View style={styles.pad}>
        <ShimmerBlock height={28} width="50%" />
        <ShimmerBlock height={48} />
        <ShimmerBlock height={48} />
        <ShimmerBlock height={96} />
      </View>
    )
  } else if (failed) {
    body = (
      <View style={styles.pad}>
        <EmptyBlock
          icon={online ? 'info' : 'offline'}
          tone="danger"
          title={online ? "Couldn't load this product" : "You're offline"}
          text={online ? 'Something went wrong. Please try again.' : 'Check your connection, then try again.'}
          action="Try again"
          onAction={() => {
            void profileQ.refetch()
            void categoriesQ.refetch()
          }}
        />
      </View>
    )
  } else if (productId && !existing) {
    body = (
      <View style={styles.pad}>
        <EmptyBlock
          icon="box"
          title="Product not found"
          text="It may have been removed from your catalog."
          action="Go back"
          onAction={() => router.back()}
        />
      </View>
    )
  } else {
    return <Editor existing={existing} categories={categoriesQ.data ?? []} />
  }

  return (
    <View style={[styles.flex, { backgroundColor: t.bg }]}>
      <Toolbar title="Product" onBack={() => router.back()} />
      {body}
    </View>
  )
}

/* ── Step indicator ─────────────────────────────────────────────────────────── */

function StepIndicator({ step }: { step: number }) {
  const { t } = useDesign()
  return (
    <View
      style={styles.steps}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`Step ${step + 1} of ${STEPS.length}, ${STEPS[step]}`}
      accessibilityValue={{ min: 1, max: STEPS.length, now: step + 1 }}
    >
      {STEPS.map((name, i) => (
        <View key={name} style={[styles.bar, { backgroundColor: i <= step ? t.primary : t.line }]} />
      ))}
    </View>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.summaryRow}>
      <Txt color="muted" style={styles.flex}>{label}</Txt>
      <Txt bold style={{ flexShrink: 1, textAlign: 'right' }}>{value}</Txt>
    </View>
  )
}

/* ── Editor ─────────────────────────────────────────────────────────────────── */

function Editor({ existing, categories }: { existing: Product | undefined; categories: Category[] }) {
  const router = useRouter()
  const navigation = useNavigation()
  const { t } = useDesign()
  const online = useOnline()
  const { data: commissions } = useCategoryCommissions()

  const initial = useMemo(() => (existing ? draftFromProduct(existing) : emptyDraft()), [existing])
  const [draft, setDraft] = useState<ProductDraft>(initial)
  const [step, setStep] = useState(0)
  const [attempted, setAttempted] = useState<number[]>([])
  const [done, setDone] = useState(false)
  const [discardOpen, setDiscardOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const pendingAction = useRef<Parameters<typeof navigation.dispatch>[0] | null>(null)
  const scroll = useRef<ScrollViewInstance>(null)

  const create = useCreateProduct(() => setDone(true))
  const update = useUpdateProduct(existing?.id ?? '', () => setDone(true))
  const remove = useDeleteProduct(() => setDone(true))
  const saving = create.isPending || update.isPending
  const busy = saving || remove.isPending

  const dirty = isDirty(draft, initial)
  usePreventRemove(dirty && !done, ({ data }) => {
    pendingAction.current = data.action
    setDiscardOpen(true)
  })
  useEffect(() => {
    if (done) router.back()
  }, [done, router])

  const set = (patch: Partial<ProductDraft>) => setDraft((d) => ({ ...d, ...patch }))
  const all = validateDraft(draft)
  const errors: DraftErrors = {}
  for (const k of Object.keys(all) as (keyof DraftErrors)[]) {
    if (attempted.includes(ERROR_STEP[k])) errors[k] = all[k]
  }

  const deal = existing ? onPlatformDeal(existing) : false
  const kind: OptionsKind = optionsKind(categories, draft.categoryId)
  const { counted, pricedBySize, lowestSizeNaira, stockTotal } = derived(draft)
  const priceKobo = draftPriceKobo(draft) ?? 0
  const impact = reviewImpact(existing, draft)
  const categoryLabel = categoryOptions(categories).find((c) => c.id === draft.categoryId)?.label
  const unchangedRate =
    existing?.pricing_model === 'COMMISSION' && existing.category_id === draft.categoryId && priceKobo === existing.price_kobo
  const percent = unchangedRate
    ? (existing?.commission_percent ?? null)
    : (commissions?.find((c) => c.category_id === draft.categoryId)?.percent ?? null)

  const requestExit = () => {
    if (dirty && !done) {
      pendingAction.current = null
      setDiscardOpen(true)
    } else router.back()
  }
  const discard = () => {
    const action = pendingAction.current
    setDiscardOpen(false)
    setDone(true)
    // A gesture/hardware back replays the navigation it interrupted; the toolbar's does not.
    if (action) setTimeout(() => navigation.dispatch(action), 0)
  }

  const goTo = (n: number) => {
    setStep(n)
    scroll.current?.scrollTo({ y: 0, animated: false })
  }

  const next = () => {
    const bad = (Object.keys(all) as (keyof DraftErrors)[]).filter((k) => ERROR_STEP[k] === step)
    setAttempted((a) => (a.includes(step) ? a : [...a, step]))
    if (bad.length > 0) return
    goTo(step + 1)
  }

  const save = () => {
    const bad = validateDraft(draft)
    if (Object.keys(bad).length > 0) {
      setAttempted([0, 1, 2, 3])
      goTo(firstErrorStep(bad))
      return
    }
    if (existing) {
      if (impact.needsReview && !reviewOpen) return setReviewOpen(true)
      const payload = buildUpdatePayload(draft, existing)
      if (!payload) return
      setReviewOpen(false)
      if (Object.keys(payload).length === 0) return setDone(true)
      update.mutate(payload)
    } else {
      const payload = buildCreatePayload(draft)
      if (payload) create.mutate(payload)
    }
  }

  const heading = STEPS[step] ?? ''
  const last = step === STEPS.length - 1

  return (
    <View style={[styles.flex, { backgroundColor: t.bg }]}>
      <Toolbar title="Product" onBack={requestExit} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.titleBlock}>
            <Txt variant="caption" bold color="muted">{`Step ${step + 1} of ${STEPS.length}`}</Txt>
            <View style={styles.titleRow}>
              <Txt variant="largeTitle" accessibilityRole="header" style={styles.flex}>{heading}</Txt>
              <Pill label={existing ? 'Edit product' : 'New product'} tone="info" />
            </View>
            <StepIndicator step={step} />
          </View>

          {!online ? <Notice tone="warn" icon="offline">You are offline. You can keep editing, but saving needs a connection.</Notice> : null}

          {step === 0 ? (
            <Box style={styles.card}>
              {existing?.approval_status === 'REJECTED' ? (
                <View style={[styles.rejected, { backgroundColor: t.redbg }]} accessibilityRole="alert">
                  <Icon name="info" size={18} color={t.red} />
                  <View style={styles.flex}>
                    <Txt bold color="red">Needs a correction</Txt>
                    <Txt variant="small" color="red">{existing.rejection_reason?.trim() || 'AVDAN did not approve this product.'}</Txt>
                    <Txt variant="small" bold color="red" style={{ marginTop: 4 }}>Edit it to resubmit</Txt>
                  </View>
                </View>
              ) : null}
              <Field
                label="Product name"
                value={draft.name}
                onChangeText={(v) => set({ name: v })}
                placeholder="e.g. Basmati Rice 25kg"
                maxLength={255}
                error={errors.name}
              />
              <View style={{ gap: 7 }}>
                <Txt bold style={{ fontSize: 14 }}>Category</Txt>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Category, ${categoryLabel ?? 'not chosen'}`}
                  onPress={() => setCategoryOpen(true)}
                  style={[styles.select, { borderColor: errors.category ? t.red : t.line, backgroundColor: t.bg }]}
                >
                  <Txt color={categoryLabel ? 'ink' : 'muted'} style={styles.flex}>{categoryLabel ?? 'Choose a category'}</Txt>
                  <Icon name="down" size={18} color={t.muted} />
                </Pressable>
                {errors.category ? <Txt variant="small" color="red" accessibilityLiveRegion="polite">{errors.category}</Txt> : null}
              </View>
              <Field
                label="Description (optional)"
                value={draft.description}
                onChangeText={(v) => set({ description: v })}
                placeholder="What makes this product worth buying?"
                multiline
                textAlignVertical="top"
                maxLength={2000}
                style={{ minHeight: 96 }}
              />
              <Txt variant="small" color="muted">
                AVDAN reviews the name, description, photos and price. Changing any of them later sends the product back for approval.
              </Txt>
            </Box>
          ) : null}

          {step === 1 ? (
            <View style={styles.stack}>
              {deal && existing ? (
                <Notice tone="other" icon="info">
                  This product is on a platform deal. AVDAN manages its price, so it cannot be changed here.
                </Notice>
              ) : null}
              <Box style={styles.card}>
                <Txt variant="title">Pricing model</Txt>
                {(
                  [
                    ['MARKUP', 'Markup', 'You set what you receive. AVDAN sets the customer price.'],
                    ['COMMISSION', 'Commission', 'You set what customers pay. AVDAN keeps the category commission.'],
                  ] as const
                ).map(([value, title, text]) => {
                  const on = draft.pricingModel === value
                  return (
                    <Pressable
                      key={value}
                      accessibilityRole="radio"
                      accessibilityState={{ selected: on, disabled: deal }}
                      accessibilityLabel={`${title}. ${text}`}
                      disabled={deal}
                      onPress={() => set({ pricingModel: value })}
                      style={[styles.radio, { borderColor: on ? t.blue : t.line, backgroundColor: on ? t.faint : t.bg, opacity: deal ? 0.6 : 1 }]}
                    >
                      <View style={[styles.dot, { borderColor: on ? t.primary : t.muted }]}>
                        {on ? <View style={[styles.dotFill, { backgroundColor: t.primary }]} /> : null}
                      </View>
                      <View style={styles.flex}>
                        <Txt bold>{title}</Txt>
                        <Txt variant="small" color="muted">{text}</Txt>
                      </View>
                    </Pressable>
                  )
                })}

                {pricedBySize ? (
                  <>
                    <Field
                      label="Lowest size price (₦)"
                      value={lowestSizeNaira === null ? '' : String(lowestSizeNaira)}
                      editable={false}
                    />
                    <Notice icon="info">Prices are set per size in Stock &amp; variants.</Notice>
                  </>
                ) : (
                  <Field
                    label={draft.pricingModel === 'COMMISSION' ? 'Selling price (₦)' : 'Your price (₦)'}
                    value={draft.price}
                    onChangeText={(v) => set({ price: v })}
                    keyboardType="decimal-pad"
                    placeholder="e.g. 4500"
                    editable={!deal}
                    error={errors.price}
                  />
                )}

                {deal && existing?.compare_at_price_kobo ? (
                  <View style={styles.dealRow}>
                    <Money label={formatKobo(existing.price_kobo)} size={18} />
                    <Money label={formatKobo(existing.compare_at_price_kobo)} previous />
                  </View>
                ) : null}

                {draft.pricingModel === 'COMMISSION' ? (
                  priceKobo > 0 ? <CommissionBreakdown priceKobo={priceKobo} percent={percent} /> : null
                ) : priceKobo > 0 ? (
                  <View style={[styles.earn, { backgroundColor: t.soft, borderColor: t.line }]}>
                    <View style={styles.summaryRow}>
                      <Txt color="muted" style={styles.flex}>Your earning per item</Txt>
                      <Money label={formatKobo(priceKobo)} size={16} />
                    </View>
                    <Txt variant="small" color="muted">Customer price is set during review.</Txt>
                  </View>
                ) : null}
              </Box>
              {existing && (existing.special_delivery_fee_kobo ?? 0) > 0 ? (
                <Notice icon="info">{`A special delivery fee of ${formatKobo(existing.special_delivery_fee_kobo ?? 0)} applies. AVDAN manages it.`}</Notice>
              ) : null}
            </View>
          ) : null}

          {step === 2 ? (
            <Box style={styles.card}>
              {counted ? (
                <View style={[styles.earn, { backgroundColor: t.soft, borderColor: t.line }]}>
                  <View style={styles.summaryRow}>
                    <Txt bold style={styles.flex}>Total stock</Txt>
                    <Txt bold>{String(stockTotal)}</Txt>
                  </View>
                  <Txt variant="small" color="muted">Counted from the sizes and colours below.</Txt>
                </View>
              ) : (
                <Field
                  label="Total stock"
                  value={draft.stock}
                  onChangeText={(v) => set({ stock: v })}
                  keyboardType="number-pad"
                  error={errors.stock}
                />
              )}
              <Txt variant="small" color="muted">Low stock: 1–5 units. Zero stock hides the item.</Txt>
              <ProductOptions
                kind={kind}
                value={draft.options}
                onChange={(options) => set({ options })}
                error={errors.options}
                locked={deal}
              />
            </Box>
          ) : null}

          {step === 3 ? (
            <View style={styles.stack}>
              <Box style={styles.card}>
                <ImagePickerField value={draft.imageUrls} onChange={(imageUrls) => set({ imageUrls })} />
              </Box>
              <Btn label="Preview listing" variant="secondary" onPress={() => setPreviewOpen(true)} />
            </View>
          ) : null}

          {step === 4 ? (
            <View style={styles.stack}>
              <Box style={styles.card}>
                <View style={styles.reviewHead}>
                  {draft.imageUrls[0] ? (
                    <Image source={{ uri: draft.imageUrls[0] }} accessibilityIgnoresInvertColors style={[styles.reviewImg, { backgroundColor: t.soft }]} />
                  ) : (
                    <View style={[styles.reviewImg, styles.center, { backgroundColor: t.soft }]}>
                      <Icon name="box" size={26} color={t.muted} />
                    </View>
                  )}
                  <View style={styles.flex}>
                    <Txt variant="title" numberOfLines={3}>{draft.name.trim() || 'Untitled product'}</Txt>
                    <Txt variant="small" color="muted">{categoryLabel ?? 'No category'}</Txt>
                    <Money label={`${pricedBySize ? 'from ' : ''}${formatKobo(priceKobo)}`} size={17} />
                    {existing ? (
                      <Pill label={listingBadge(existing).label} tone={listingBadge(existing).tone} />
                    ) : (
                      <Pill label="Awaiting approval" tone="warn" />
                    )}
                  </View>
                </View>
                <Row label="Pricing model" value={draft.pricingModel === 'COMMISSION' ? 'Commission' : 'Markup'} />
                <Row label="Stock" value={String(counted ? stockTotal : draft.stock || 0)} />
                {hasOptions(draft.options) ? (
                  <Row
                    label="Options"
                    value={[...Object.keys(draft.options.rows).filter((k) => k !== ''), ...draft.options.colors].join(', ') || 'None'}
                  />
                ) : null}
                <Row label="Photos" value={String(draft.imageUrls.length)} />
                {draft.description.trim() ? <Txt variant="small" color="muted" numberOfLines={4}>{draft.description.trim()}</Txt> : null}
                <Notice tone="warn" icon="info">
                  {existing && impact.needsReview
                    ? impact.reasons.join(' ')
                    : existing
                      ? 'Stock and availability changes go live straight away.'
                      : 'Reviewed by AVDAN. Products must be approved before becoming visible.'}
                </Notice>
                {existing && impact.needsReview && draft.pricingModel === existing.pricing_model && draftPriceKobo(draft) !== existing.price_kobo ? (
                  <Notice tone="warn" icon="info">A new price goes to AVDAN for review. The product is hidden until approved.</Notice>
                ) : null}
                <Btn label="Preview customer listing" variant="secondary" onPress={() => setPreviewOpen(true)} />
              </Box>
              {existing ? (
                <Btn label="Remove product" variant="danger" icon="trash" onPress={() => setRemoveOpen(true)} disabled={busy} />
              ) : null}
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>

      <ActionBar>
        <View style={styles.actions}>
          <Btn label="Back" variant="secondary" onPress={step === 0 ? requestExit : () => goTo(step - 1)} disabled={busy} style={styles.flex} />
          {last ? (
            <Btn
              label={existing ? 'Save changes' : 'Add product'}
              busy={saving}
              busyLabel="Saving"
              disabled={!online || remove.isPending}
              onPress={save}
              style={styles.flex}
            />
          ) : (
            <Btn label="Continue" onPress={next} style={styles.flex} />
          )}
        </View>
      </ActionBar>

      <EditSheet visible={categoryOpen} title="Choose a category" onClose={() => setCategoryOpen(false)}>
        {categoryOptions(categories).map((c) => {
          const on = c.id === draft.categoryId
          return (
            <Pressable
              key={c.id}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => {
                set({ categoryId: c.id })
                setCategoryOpen(false)
              }}
              style={[styles.option, { borderColor: on ? t.blue : t.line, backgroundColor: on ? t.faint : t.bg }]}
            >
              <Txt bold={on} style={[styles.flex, { color: on ? t.blue : t.ink }]}>{c.label}</Txt>
              {on ? <Icon name="check" size={18} color={t.blue} /> : null}
            </Pressable>
          )
        })}
      </EditSheet>

      <Sheet visible={discardOpen} title="Discard unsaved changes?" onClose={() => setDiscardOpen(false)}>
        <Txt color="muted">Your edits will be lost if you leave this screen.</Txt>
        <Btn label="Keep editing" onPress={() => setDiscardOpen(false)} />
        <Btn label="Discard changes" variant="danger" onPress={discard} />
      </Sheet>

      <Sheet visible={removeOpen} title="Remove this product?" onClose={() => setRemoveOpen(false)}>
        <Txt color="muted">Customers will no longer see it. This cannot be undone.</Txt>
        <Btn
          label="Remove product"
          variant="danger"
          busy={remove.isPending}
          busyLabel="Removing"
          onPress={() => {
            if (existing) remove.mutate(existing.id, { onSettled: () => setRemoveOpen(false) })
          }}
        />
        <Btn label="Cancel" variant="secondary" onPress={() => setRemoveOpen(false)} />
      </Sheet>

      <Sheet visible={reviewOpen} title="Send to AVDAN for review?" onClose={() => setReviewOpen(false)}>
        {impact.reasons.map((r) => (
          <Notice key={r} tone="warn" icon="info">{r}</Notice>
        ))}
        {existing?.approval_status === 'APPROVED' ? (
          <Txt color="muted">The product is hidden from customers until AVDAN approves it.</Txt>
        ) : null}
        <Btn label="Save & submit for review" busy={update.isPending} busyLabel="Submitting" onPress={save} />
        <Btn label="Keep editing" variant="secondary" onPress={() => setReviewOpen(false)} />
      </Sheet>

      <Sheet visible={previewOpen} title="Customer listing" onClose={() => setPreviewOpen(false)}>
        <View style={[styles.preview, { borderColor: t.line }]}>
          {draft.imageUrls[0] ? (
            <Image source={{ uri: draft.imageUrls[0] }} accessibilityIgnoresInvertColors style={[styles.previewImg, { backgroundColor: t.soft }]} />
          ) : (
            <View style={[styles.previewImg, styles.center, { backgroundColor: t.soft }]}>
              <Icon name="box" size={32} color={t.muted} />
            </View>
          )}
          <View style={{ padding: 13, gap: 4 }}>
            <Txt variant="title">{draft.name.trim() || 'Product name'}</Txt>
            {draft.pricingModel === 'COMMISSION' || existing?.approval_status === 'APPROVED' ? (
              <Money label={`${pricedBySize ? 'from ' : ''}${formatKobo(priceKobo)}`} size={18} />
            ) : (
              <Txt color="muted">Price set by AVDAN during review</Txt>
            )}
            {draft.description.trim() ? <Txt variant="small" color="muted">{draft.description.trim()}</Txt> : null}
          </View>
        </View>
        <Txt variant="small" color="muted">A rough preview. The final listing is arranged by AVDAN.</Txt>
      </Sheet>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  pad: { padding: 18, gap: 14 },
  body: { paddingHorizontal: 18, paddingBottom: 28, gap: 14 },
  titleBlock: { gap: 6, paddingTop: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  steps: { flexDirection: 'row', gap: 6, marginTop: 4 },
  bar: { flex: 1, height: 4, borderRadius: 4 },
  card: { gap: 14 },
  stack: { gap: 14 },
  select: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 13 },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 14, paddingHorizontal: 14 },
  radio: { flexDirection: 'row', gap: 12, borderWidth: 1, borderRadius: 14, padding: 13, alignItems: 'flex-start' },
  dot: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  dotFill: { width: 10, height: 10, borderRadius: 5 },
  earn: { borderWidth: 1, borderRadius: 14, padding: 13, gap: 6 },
  dealRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  rejected: { flexDirection: 'row', gap: 10, padding: 13, borderRadius: 14 },
  reviewHead: { flexDirection: 'row', gap: 12 },
  reviewImg: { width: 80, height: 80, borderRadius: 14 },
  center: { alignItems: 'center', justifyContent: 'center' },
  actions: { flexDirection: 'row', gap: 12 },
  preview: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  previewImg: { width: '100%', height: 180 },
})
