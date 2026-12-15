import { Profile } from '@/modules/shop/components/profile'
import { AccountGate } from '@/modules/shop/components/account-gate'

export default function ProfileScreen() {
  return (
    <AccountGate
      heading="Profile"
      icon="user"
      title="Make AVDAN yours"
      text="Sign in to manage your details, wishlist and favourite stores."
    >
      <Profile />
    </AccountGate>
  )
}
