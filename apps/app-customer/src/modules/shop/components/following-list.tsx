import { useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import { useRouter, type Href } from 'expo-router'
import { Btn, EmptyBlock, ShimmerBlock, Toolbar, Txt, designLayout, useDesign } from '@avdan/mobile'

import { LoadFailed, useGoBack } from '@/components/catalog'
import { StoreRow } from '@/components/store-row'
import { UnfollowSheet } from '@/components/unfollow-sheet'
import { useFollowedVendors } from '../hooks/use-following'
import { useFollowingStore } from '../store/following.store'

const EDGE = designLayout.edge

/** Stores followed on this device (the account endpoint for follows is not built yet). */
export function FollowingList() {
  const { t } = useDesign()
  const router = useRouter()
  const goBack = useGoBack()
  const ids = useFollowingStore((s) => s.ids)
  const hydrated = useFollowingStore((s) => s.hydrated)
  const [target, setTarget] = useState<{ id: string; name: string } | null>(null)
  const { data, isLoading, isError, refetch } = useFollowedVendors(ids)
  // Keep the order they were followed in (newest first), and drop ids the server no longer lists.
  const vendors = ids.flatMap((id) => data?.items.find((v) => v.id === id) ?? [])

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <Toolbar title="Followed stores" onBack={goBack} />
      {hydrated && ids.length === 0 ? (
        <EmptyBlock
          icon="store"
          title="You are not following any store"
          text="Follow a store from its page to find it quickly here."
          action="Explore stores"
          onAction={() => router.push('/vendors' as Href)}
        />
      ) : !hydrated || isLoading ? (
        <View style={styles.list} accessibilityLabel="Loading followed stores">
          {[0, 1].map((i) => <ShimmerBlock key={i} height={112} radius={18} />)}
        </View>
      ) : isError ? (
        <LoadFailed what="followed stores" onRetry={() => void refetch()} />
      ) : (
        <ScrollView contentContainerStyle={styles.list} showsVerticalScrollIndicator={false}>
          <Txt variant="small" color="muted">{`${vendors.length} ${vendors.length === 1 ? 'store' : 'stores'}`}</Txt>
          {vendors.map((v) => (
            <StoreRow
              key={v.id}
              vendor={v}
              trailing={<Btn label="Following" variant="secondary" small onPress={() => setTarget({ id: v.id, name: v.name })} />}
            />
          ))}
        </ScrollView>
      )}
      <UnfollowSheet store={target} onClose={() => setTarget(null)} />
    </View>
  )
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: EDGE, paddingBottom: 32, gap: 12 },
})
