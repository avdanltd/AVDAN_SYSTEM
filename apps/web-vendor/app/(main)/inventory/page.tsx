import { FILTERS, type InventoryFilter } from '@/modules/inventory/lib/inventory'
import { InventoryPage } from '@/modules/inventory/components/inventory-page'

export default async function Page({ searchParams }: { searchParams: Promise<{ bulk?: string; filter?: string }> }) {
  const { bulk, filter } = await searchParams
  const initialFilter = FILTERS.some((f) => f.value === filter) ? (filter as InventoryFilter) : 'all'
  return <InventoryPage bulk={bulk === '1'} initialFilter={initialFilter} />
}
