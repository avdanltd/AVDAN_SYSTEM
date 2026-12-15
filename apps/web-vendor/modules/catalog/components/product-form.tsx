'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import {
  Button,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  Switch,
  Textarea,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  OptionsEditor,
  hasOptions,
  optionsDraftFrom,
  optionsPayload,
  optionsTotal,
} from '@avdan/ui'
import type { OptionsDraft } from '@avdan/ui'
import type { Product } from '../types'
import { useCreateProduct } from '../hooks/use-create-product'
import { useUpdateProduct } from '../hooks/use-update-product'
import { useCategories, useCategoryCommissions } from '../hooks/use-categories'
import { CommissionBreakdown } from './commission-breakdown'
import { categoryOptions } from '../lib/product-status'
import { ImageUploadField } from './image-upload-field'

const productSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  description: z.string().optional(),
  price_naira: z
    .number({ invalid_type_error: 'Price is required' })
    .min(1, 'Minimum price is ₦1'),
  stock_qty: z
    .number({ invalid_type_error: 'Stock quantity is required' })
    .int('Must be a whole number')
    .min(0, 'Cannot be negative'),
  available: z.boolean().default(true),
  category_id: z.string().min(1, 'Please select a category'),
  image_urls: z.array(z.string()).max(3, 'Up to 3 images').default([]),
  pricing_model: z.enum(['MARKUP', 'COMMISSION']).default('MARKUP'),
  options: z.custom<OptionsDraft>().default({ colors: [], rows: {} }),
})

type ProductFormValues = z.infer<typeof productSchema>

interface ProductFormProps {
  product?: Product
  onSuccess?: () => void
}

export function ProductForm({ product, onSuccess }: ProductFormProps) {
  const isEditing = Boolean(product)
  const { mutate: createProduct, isPending: creating } = useCreateProduct()
  const { mutate: updateProduct, isPending: updating } = useUpdateProduct()
  const { data: categories = [] } = useCategories()
  const { data: commissions = [] } = useCategoryCommissions()
  const isPending = creating || updating

  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: {
      name: product?.name ?? '',
      description: product?.description ?? '',
      price_naira: product ? product.price_kobo / 100 : 0,
      stock_qty: product?.stock_qty ?? 0,
      available: product?.available ?? true,
      category_id: product?.category_id ?? '',
      image_urls: product?.image_urls ?? [],
      pricing_model: product?.pricing_model ?? 'MARKUP',
      options: optionsDraftFrom(product),
    },
  })

  useEffect(() => {
    if (product) {
      form.reset({
        name: product.name,
        description: product.description ?? '',
        price_naira: product.price_kobo / 100,
        stock_qty: product.stock_qty,
        available: product.available,
        category_id: product.category_id ?? '',
        image_urls: product.image_urls ?? [],
        pricing_model: product.pricing_model ?? 'MARKUP',
        options: optionsDraftFrom(product),
      })
    }
  }, [product, form])

  const categoryId = form.watch('category_id')
  const model = form.watch('pricing_model')
  const price = form.watch('price_naira')
  // A product keeps the rate it was priced at until its price, category or model changes.
  const unchanged =
    product?.pricing_model === 'COMMISSION' &&
    product.category_id === categoryId &&
    Math.round(price * 100) === product.price_kobo
  const percent = unchanged
    ? product.commission_percent
    : commissions.find((c) => c.category_id === categoryId)?.percent
  const sizeType = categories.find((c) => c.id === categoryId)?.size_type
  // Shoes and clothes list sizes; everything else lists units (kg, litres…) if it has them.
  const kind = sizeType ?? 'unit'
  const draft = form.watch('options')
  const countedBySize = hasOptions(draft)
  const sizePrices = Object.values(draft.rows).flatMap((r) => (r.price && r.price > 0 ? [r.price] : []))
  const pricedBySize = Object.keys(draft.rows).some((k) => k !== '')

  function onSubmit(values: ProductFormValues) {
    const options = optionsPayload(values.options)
    if (options.error) {
      form.setError('options', { message: options.error })
      return
    }
    const lowest = options.size_prices ? Math.min(...Object.values(options.size_prices)) : undefined
    const payload = {
      name: values.name,
      description: values.description || undefined,
      // The form works in naira; every amount crossing the API is an integer number of kobo.
      price_kobo: lowest ?? Math.round(values.price_naira * 100),
      stock_qty: countedBySize ? optionsTotal(values.options) : values.stock_qty,
      available: values.available,
      category_id: values.category_id,
      image_urls: values.image_urls,
      pricing_model: values.pricing_model,
      // Taking every option off sends empty values, which clears them.
      colors: options.colors ?? [],
      variant_stock: options.variant_stock ?? {},
      size_stock: options.size_stock ?? {},
      size_prices: options.size_prices ?? {},
    }

    if (isEditing && product) {
      updateProduct(
        { id: product.id, data: payload },
        { onSuccess: () => { form.reset(); onSuccess?.() } },
      )
    } else {
      createProduct(payload, {
        onSuccess: () => { form.reset(); onSuccess?.() },
      })
    }
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Product Name</FormLabel>
              <FormControl>
                <Input placeholder="e.g. Samsung Galaxy A55" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="category_id"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Category</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {categoryOptions(categories).map((cat) => (
                    <SelectItem key={cat.id} value={cat.id}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="options"
          render={({ field }) => (
            <FormItem>
              <OptionsEditor
                kind={kind}
                value={field.value}
                onChange={(next) => {
                  form.clearErrors('options')
                  field.onChange(next)
                  const prices = Object.values(next.rows).flatMap((r) => (r.price && r.price > 0 ? [r.price] : []))
                  if (prices.length > 0) form.setValue('price_naira', Math.min(...prices))
                }}
              />
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description <span className="text-xs text-muted-foreground">(optional)</span></FormLabel>
              <FormControl>
                <Textarea placeholder="Describe the product…" rows={3} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="image_urls"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Product Images</FormLabel>
              <FormControl>
                <ImageUploadField value={field.value} onChange={field.onChange} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="pricing_model"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Pricing Model</FormLabel>
              <Select onValueChange={field.onChange} value={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="MARKUP">Markup: you set what you receive</SelectItem>
                  <SelectItem value="COMMISSION">Commission: you set what customers pay</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="price_naira"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  {model === 'COMMISSION' ? 'Selling price (₦)' : 'Your price (₦)'}
                  {pricedBySize && <span className="text-xs text-muted-foreground"> (lowest size)</span>}
                </FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    step="0.01"
                    placeholder="e.g. 2500"
                    {...field}
                    value={pricedBySize && sizePrices.length > 0 ? Math.min(...sizePrices) : field.value}
                    readOnly={pricedBySize}
                    disabled={pricedBySize}
                    onChange={(e) => field.onChange(e.target.valueAsNumber)}
                  />
                </FormControl>
                <FormMessage />
                {model === 'MARKUP' && field.value > 0 && (
                  <p className="text-xs text-muted-foreground">
                    You are paid ₦{field.value.toLocaleString('en-NG')} per unit; AVDAN reviews
                    it and sets the price customers see. Changing the price, name, description or photos
                    later sends the product back to AVDAN for approval.
                  </p>
                )}
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="stock_qty"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{countedBySize ? 'Stock Qty (all options)' : 'Stock Qty'}</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    placeholder="0"
                    {...field}
                    value={countedBySize ? optionsTotal(draft) : field.value}
                    readOnly={countedBySize}
                    disabled={countedBySize}
                    onChange={(e) => field.onChange(e.target.valueAsNumber)}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {model === 'COMMISSION' && price > 0 && (
            <CommissionBreakdown priceKobo={Math.round(price * 100)} percent={percent ?? null} />
        )}

        <FormField
          control={form.control}
          name="available"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center gap-3">
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} id="available-switch" />
                </FormControl>
                <Label htmlFor="available-switch" className="cursor-pointer">
                  Available for purchase
                </Label>
              </div>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end gap-2 pt-2">
          <Button type="submit" disabled={isPending}>
            {isPending
              ? isEditing ? 'Saving…' : 'Creating…'
              : isEditing ? 'Save Changes' : 'Add Product'}
          </Button>
        </div>
      </form>
    </Form>
  )
}
