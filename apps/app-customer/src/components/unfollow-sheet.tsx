import { View } from 'react-native'
import { Btn, LinkBtn, Sheet, Txt, toast } from '@avdan/mobile'

import { useFollowingStore } from '@/modules/shop/store/following.store'

/** Asks before a store leaves the followed list. `store` is null while the sheet is closed. */
export function UnfollowSheet({ store, onClose }: { store: { id: string; name: string } | null; onClose: () => void }) {
  const remove = useFollowingStore((s) => s.remove)
  return (
    <Sheet visible={store !== null} title="Unfollow this store?" onClose={onClose}>
      <View style={{ gap: 12 }}>
        <Txt>{store ? `${store.name} will leave your Followed stores. You can follow it again from its page.` : ''}</Txt>
        <Btn
          label="Unfollow"
          variant="danger"
          onPress={() => {
            if (store) {
              remove(store.id)
              toast.success('Unfollowed', store.name)
            }
            onClose()
          }}
        />
        <LinkBtn label="Keep following" onPress={onClose} />
      </View>
    </Sheet>
  )
}
