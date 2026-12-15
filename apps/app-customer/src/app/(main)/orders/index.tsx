import { OrdersList } from '@/modules/shop/components/orders-list'
import { AccountGate } from '@/modules/shop/components/account-gate'

export default function OrdersScreen() {
  return (
    <AccountGate
      heading="My orders"
      icon="box"
      title="Your orders in one place"
      text="Sign in to track deliveries, review orders and see your purchase history."
    >
      <OrdersList />
    </AccountGate>
  )
}
