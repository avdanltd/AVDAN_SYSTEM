import { CatalogPage } from '@/modules/catalog/components/catalog-page'

export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams
  return <CatalogPage show={show} />
}
