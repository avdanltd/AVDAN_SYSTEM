'use client'

import { useState } from 'react'
import {
  ActionDialog,
  Button,
  CategoryIcon,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  FilterBar,
  PageHeader,
  RecordStatusPill,
  RecordTable,
  SearchInput,
  type RecordColumn,
} from '@avdan/ui'
import { Plus, MoreHorizontal, Pencil, PowerOff } from 'lucide-react'
import { ReadOnlyNotice } from '@/components/common/read-only-notice'
import { PageWrapper } from '@/components/layout/page-wrapper'
import { useCan } from '@/modules/auth/hooks/use-session'
import { useCategories, useCategoryCommissions, useDeactivateCategory } from '../hooks/use-categories'
import { CategoryDialog } from './category-dialog'
import type { Category } from '../types'

export function CategoriesPage() {
  const { data: categories = [], isLoading, isError, refetch } = useCategories()
  const isAdmin = useCan('categories:edit')
  const deactivate = useDeactivateCategory()
  const { data: commissions = [] } = useCategoryCommissions()
  const [query, setQuery] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<Category | null>(null)
  const [parentForNew, setParentForNew] = useState<string | null>(null)
  const [deactivating, setDeactivating] = useState<Category | null>(null)

  // Each top-level category followed by its sub-categories.
  const topLevel = categories.filter((c) => !c.parent_id)
  const ordered = [
    ...topLevel.flatMap((c) => [c, ...categories.filter((s) => s.parent_id === c.id)]),
    // A sub-category whose parent is inactive/missing still shows, rather than vanishing.
    ...categories.filter((c) => c.parent_id && !topLevel.some((t) => t.id === c.parent_id)),
  ]
  const needle = query.trim().toLowerCase()
  const rows = needle
    ? ordered.filter((c) => c.name.toLowerCase().includes(needle) || c.slug.toLowerCase().includes(needle))
    : ordered
  const childCount = deactivating ? categories.filter((c) => c.parent_id === deactivating.id).length : 0

  function openDialog(category: Category | null, parentId: string | null) {
    setEditing(category)
    setParentForNew(parentId)
    setDialogOpen(true)
  }

  function closeDeactivate() {
    deactivate.reset()
    setDeactivating(null)
  }

  const allColumns: RecordColumn<Category>[] = [
    {
      key: 'name',
      header: 'Category',
      primary: true,
      cell: (cat) => (
        <div className={`flex items-center gap-3 ${cat.parent_id ? 'pl-6' : ''}`}>
          {cat.parent_id && <span aria-label="Sub-category" className="text-muted-foreground">↳</span>}
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-info-muted text-info">
            <CategoryIcon name={cat.icon} className="h-4 w-4" />
          </span>
          <span className="font-bold">{cat.name}</span>
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      cell: (cat) =>
        cat.description ? (
          <span className="line-clamp-2 text-muted-foreground">{cat.description}</span>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
    {
      key: 'slug',
      header: 'Slug',
      cell: (cat) => <code className="rounded bg-secondary px-1.5 py-0.5 text-xs text-muted-foreground">{cat.slug}</code>,
    },
    {
      key: 'commission',
      header: 'Commission',
      align: 'right',
      cell: (cat) => {
        const rate = commissions.find((c) => c.category_id === cat.id)
        if (!rate) return <span className="text-muted-foreground">—</span>
        return (
          <span>
            {rate.percent}%
            {rate.own_percent == null && <span className="ml-1 text-xs text-muted-foreground">inherited</span>}
          </span>
        )
      },
    },
    { key: 'sort_order', header: 'Sort', align: 'right', cell: (cat) => cat.sort_order },
    {
      key: 'active',
      header: 'Status',
      cell: (cat) => <RecordStatusPill status={cat.active ? 'active' : 'inactive'} />,
    },
    {
      key: 'actions',
      header: 'Actions',
      actions: true,
      cell: (cat) => (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`Actions for ${cat.name}`}>
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={() => openDialog(cat, null)} className="min-h-11 gap-2">
              <Pencil className="h-3.5 w-3.5" /> Edit
            </DropdownMenuItem>
            {!cat.parent_id && (
              <DropdownMenuItem onClick={() => openDialog(null, cat.id)} className="min-h-11 gap-2">
                <Plus className="h-3.5 w-3.5" /> Add sub-category
              </DropdownMenuItem>
            )}
            {cat.active && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={() => setDeactivating(cat)}
                  className="min-h-11 gap-2 text-destructive focus:text-destructive"
                >
                  <PowerOff className="h-3.5 w-3.5" /> Deactivate
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      ),
    },
  ]

  // Creating and changing categories is admin only.
  const columns = isAdmin ? allColumns : allColumns.filter((c) => c.key !== 'actions')
  const subCount = categories.length - topLevel.length

  return (
    <PageWrapper>
      <PageHeader
        className="mb-0"
        title="Categories"
        description={
          categories.length
            ? `${topLevel.length} categor${topLevel.length === 1 ? 'y' : 'ies'} and ${subCount} sub-categor${subCount === 1 ? 'y' : 'ies'} for vendors to assign to products.`
            : 'Organise the marketplace taxonomy and category commissions.'
        }
        actions={
          isAdmin && (
            <Button className="min-h-11 gap-2" onClick={() => openDialog(null, null)}>
              <Plus className="h-4 w-4" /> New category
            </Button>
          )
        }
      />
      <ReadOnlyNotice permission="categories:edit">You can view categories. Changes need an administrator.</ReadOnlyNotice>

      <FilterBar>
        <SearchInput value={query} onChange={setQuery} placeholder="Search category or slug" />
      </FilterBar>

      <RecordTable
        label="Category hierarchy"
        columns={columns}
        rows={rows}
        rowKey={(row) => row.id}
        loading={isLoading}
        error={isError && "Couldn't load categories."}
        onRetry={() => void refetch()}
        filtered={needle !== ''}
        onClearFilters={() => setQuery('')}
        empty={{ title: 'No categories yet', message: 'Create the first category so vendors can classify their products.' }}
      />

      <CategoryDialog
        open={dialogOpen}
        onOpenChange={(open) => {
          setDialogOpen(open)
          if (!open) { setEditing(null); setParentForNew(null) }
        }}
        editing={editing}
        defaultParentId={parentForNew}
      />

      <ActionDialog
        open={deactivating !== null}
        onOpenChange={(open) => !open && closeDeactivate()}
        title={`Deactivate "${deactivating?.name ?? ''}"?`}
        description={`Vendors will no longer see it when creating products.${
          childCount ? ` Its ${childCount} sub-categor${childCount === 1 ? 'y is' : 'ies are'} deactivated too.` : ''
        } Existing products keep their category. It cannot be reactivated from this panel.`}
        confirmLabel="Deactivate"
        destructive
        loading={deactivate.isPending}
        error={deactivate.error?.message}
        onConfirm={() => {
          if (deactivating) deactivate.mutate(deactivating.id, { onSuccess: closeDeactivate })
        }}
      />
    </PageWrapper>
  )
}
