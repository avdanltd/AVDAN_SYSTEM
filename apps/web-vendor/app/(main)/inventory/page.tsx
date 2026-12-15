import { InventoryPage } from '@/modules/inventory/components/inventory-page'

export default async function Page({ searchParams }: { searchParams: Promise<{ bulk?: string }> }) {
  const { bulk } = await searchParams
  return <InventoryPage bulk={bulk === '1'} />
}
