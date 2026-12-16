'use client'

import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Button,
  CategoryIcon,
  FilterSelect,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  Input,
  ResponsiveDialog,
  Textarea,
} from '@avdan/ui'
import { categoryCreateSchema, type CategoryCreateForm } from '../schemas/category.schemas'
import {
  useCategories,
  useCategoryCommissions,
  useCreateCategory,
  useUpdateCategory,
} from '../hooks/use-categories'
import type { Category } from '../types'

/** The icons CategoryIcon can draw; anything else shows the plain tag. */
const ICONS = ['activity', 'baby', 'book', 'cpu', 'heart', 'home', 'shirt', 'shopping-bag']

interface CategoryDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  editing?: Category | null
  /** Pre-select this parent when creating (the "Add sub-category" action). */
  defaultParentId?: string | null
}

export function CategoryDialog({ open, onOpenChange, editing, defaultParentId }: CategoryDialogProps) {
  const { data: all = [] } = useCategories()
  // Only top-level categories can be parents (one level of nesting), and a category that already
  // has sub-categories can't itself become one.
  const hasChildren = !!editing && all.some((c) => c.parent_id === editing.id)
  const parents = all.filter((c) => !c.parent_id && c.id !== editing?.id)
  const { data: commissions = [] } = useCategoryCommissions()
  const ownPercent = commissions.find((c) => c.category_id === editing?.id)?.own_percent
  const { mutate: create, isPending: creating } = useCreateCategory()
  const { mutate: update, isPending: updating } = useUpdateCategory()
  const isPending = creating || updating

  const form = useForm<CategoryCreateForm>({
    resolver: zodResolver(categoryCreateSchema),
    defaultValues: {
      name: '',
      description: '',
      icon: '',
      parent_id: 'none',
      sort_order: 0,
      commission_percent: '',
    },
  })

  useEffect(() => {
    if (editing) {
      form.reset({
        name: editing.name,
        description: editing.description ?? '',
        icon: editing.icon ?? '',
        parent_id: editing.parent_id ?? 'none',
        sort_order: editing.sort_order,
        commission_percent: ownPercent == null ? '' : String(ownPercent),
      })
    } else {
      form.reset({
        name: '',
        description: '',
        icon: '',
        parent_id: defaultParentId ?? 'none',
        sort_order: 0,
        commission_percent: '',
      })
    }
  }, [editing, defaultParentId, open, form, ownPercent])

  function handleSubmit(values: CategoryCreateForm) {
    const { parent_id, commission_percent, ...rest } = values
    const payload = {
      ...rest,
      commission_percent: commission_percent === '' ? null : Number(commission_percent),
      description: values.description || null,
      icon: values.icon || null,
    }

    if (editing) {
      // The API skips null fields on update, so an emptied field is sent as "" to clear it.
      update(
        {
          id: editing.id,
          data: {
            ...payload,
            description: values.description ?? '',
            icon: values.icon ?? '',
            parent_id: parent_id === 'none' ? '' : parent_id,
          },
        },
        { onSuccess: () => { form.reset(); onOpenChange(false) } },
      )
    } else {
      create({ ...payload, parent_id: parent_id === 'none' ? null : parent_id }, { onSuccess: () => { form.reset(); onOpenChange(false) } })
    }
  }

  const formId = 'category-form'

  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(next) => { if (!isPending) onOpenChange(next) }}
      title={editing ? 'Edit category' : defaultParentId ? 'New sub-category' : 'New category'}
      description={
        editing
          ? 'Changes apply immediately to all vendors and products.'
          : 'Vendors can assign this category to their products.'
      }
      footer={
        <>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)} disabled={isPending}>
            Cancel
          </Button>
          <Button type="submit" form={formId} className="min-h-11" disabled={isPending}>
            {isPending ? (editing ? 'Saving…' : 'Creating…') : (editing ? 'Save changes' : 'Create category')}
          </Button>
        </>
      }
    >
        <Form {...form}>
          <form id={formId} onSubmit={form.handleSubmit(handleSubmit)} className="flex flex-col gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input className="h-11" placeholder="e.g. Electronics" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="parent_id"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Parent category <span className="text-xs text-muted-foreground">(makes this a sub-category)</span></FormLabel>
                  <FormControl>
                    <fieldset disabled={hasChildren} className="min-w-0">
                      <FilterSelect
                        label="Parent category"
                        className="w-full disabled:opacity-50"
                        value={field.value}
                        onChange={field.onChange}
                        options={[
                          { value: 'none', label: 'None (top-level category)' },
                          ...parents.map((c) => ({ value: c.id, label: c.name })),
                        ]}
                      />
                    </fieldset>
                  </FormControl>
                  {hasChildren && (
                    <p className="text-xs text-muted-foreground">
                      This category has sub-categories, so it can&apos;t be placed under another one.
                    </p>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="commission_percent"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Commission (%)</FormLabel>
                  <FormControl>
                    <Input className="h-11" type="number" min={0} max={90} placeholder="Leave empty to inherit" {...field} />
                  </FormControl>
                  <p className="text-xs text-muted-foreground">
                    AVDAN&apos;s share of commission-priced products. Empty uses the parent category&apos;s rate, or
                    the platform default. A new rate applies to products priced from now on.
                  </p>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="icon"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Icon</FormLabel>
                  <div role="group" aria-label="Icon" className="flex flex-wrap gap-2">
                    {['', ...ICONS, ...(field.value && !ICONS.includes(field.value.toLowerCase()) ? [field.value] : [])].map((name) => {
                      const selected = (field.value ?? '').toLowerCase() === name.toLowerCase()
                      return (
                        <button
                          key={name || 'none'}
                          type="button"
                          aria-pressed={selected}
                          aria-label={name || 'Default tag'}
                          title={name || 'Default tag'}
                          onClick={() => field.onChange(name)}
                          className={`flex h-11 w-11 items-center justify-center rounded-xl border-2 ${
                            selected ? 'border-info bg-info-muted text-info' : 'border-border text-muted-foreground'
                          }`}
                        >
                          <CategoryIcon name={name} className="h-5 w-5" />
                        </button>
                      )
                    })}
                  </div>
                  <p className="text-xs text-muted-foreground">Selected: {field.value || 'default tag'}</p>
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
                    <Textarea
                      placeholder="Short description shown to customers"
                      className="resize-none"
                      rows={2}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="sort_order"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sort order <span className="text-xs text-muted-foreground">(lower = appears first)</span></FormLabel>
                  <FormControl>
                    <Input className="h-11" type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </form>
        </Form>
    </ResponsiveDialog>
  )
}
