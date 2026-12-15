import { CatalogPage } from '@/modules/catalog/components/catalog-page'

export default async function Page({ searchParams }: { searchParams: Promise<{ show?: string; editor?: string }> }) {
  const { show, editor } = await searchParams
  return <CatalogPage show={show} editor={editor} />
}
