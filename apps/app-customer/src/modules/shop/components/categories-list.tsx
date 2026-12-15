import { ScrollView, StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import { BlockTitle, Btn, EmptyBlock, SearchBar, ShimmerBlock, Toolbar, designLayout, useDesign } from '@avdan/mobile'

import { CATEGORY_COLUMN_GAP, CategoryTile } from '@/components/category-tile'
import { LoadFailed, useGoBack } from '@/components/catalog'
import { useCategories } from '../hooks/use-shop'

const EDGE = designLayout.edge

export function CategoriesList() {
  const { t } = useDesign()
  const router = useRouter()
  const goBack = useGoBack()
  const { data: categories, isLoading, isError, refetch } = useCategories()
  const topLevel = (categories ?? []).filter((c) => !c.parent_id)

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Categories" onBack={goBack} />
      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <SearchBar editable={false} onPress={() => router.push('/search')} />
        {isLoading ? (
          <View style={styles.grid} accessibilityLabel="Loading categories">
            {Array.from({ length: 6 }, (_, i) => (
              <ShimmerBlock key={i} height={120} width="31%" radius={22} />
            ))}
          </View>
        ) : isError ? (
          <LoadFailed what="categories" onRetry={() => void refetch()} />
        ) : topLevel.length === 0 ? (
          <EmptyBlock icon="grid" title="No categories yet" text="Categories will show up here once vendors start listing products." />
        ) : (
          <>
            <View style={styles.grid}>
              {topLevel.map((c) => (
                <CategoryTile key={c.id} category={c} />
              ))}
            </View>
            <BlockTitle title="Shop all" link="View all" onLink={() => router.push('/products')} />
            <Btn label="Browse all products" variant="secondary" onPress={() => router.push('/products')} />
          </>
        )}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: EDGE, paddingBottom: 32, paddingTop: 4, gap: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: CATEGORY_COLUMN_GAP, rowGap: 22 },
})
