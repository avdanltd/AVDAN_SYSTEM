/** What each recorded action is called on screen. An action not listed falls back to its own words. */
const ACTIONS: Record<string, string> = {
  'user.status': 'Changed account status',
  'user.invite': 'Invited a staff member',
  'user.invite_resend': 'Re-sent an invitation',
  'user.invite_revoke': 'Revoked an invitation',
  'user.invite_accept': 'Accepted an invitation',
  'user.role_change': 'Changed a staff role',
  'user.hub_assign': 'Assigned a hub agent',
  'user.delete_account': 'Deleted their account',
  'vendor.status': 'Changed vendor status',
  'vendor.message': 'Messaged a vendor',
  'vendor.delete': 'Deleted a vendor',
  'vendor.restore': 'Restored a vendor',
  'dispatch.assign': 'Assigned a rider',
  'dispatch.reassign': 'Gave a delivery to another rider',
  'business.link_approve': 'Approved a branch request',
  'business.link_reject': 'Rejected a branch request',
  'business.rename': 'Renamed a business',
  'business.link': 'Linked a vendor to a business',
  'business.unlink': 'Unlinked a vendor from a business',
  'product.approve': 'Approved a product',
  'product.reject': 'Rejected a product',
  'product.category': 'Changed a product category',
  'order.status_override': 'Changed an order status',
  'payment.refund': 'Refunded a customer',
  'payout.approve': 'Approved a payout',
  'payout.reject': 'Rejected a payout',
  'payout.account_change': 'Changed payout account',
  'review.hide': 'Hid a review',
  'review.unhide': 'Restored a review',
  'review.dismiss_reports': 'Dismissed review reports',
  'hub.create': 'Created a hub',
  'hub.update': 'Edited a hub',
  'hub.delete': 'Deleted a hub',
  'config.update': 'Changed platform settings',
}

export const words = (value: string): string => value.replace(/[._]/g, ' ').replace(/^\w/, (c) => c.toUpperCase())

export const actionLabel = (action: string): string => ACTIONS[action] ?? words(action)

/** The filter list: the part of an action before the dot. */
export const ACTION_GROUPS: { value: string; label: string }[] = [
  { value: '', label: 'All activity' },
  { value: 'user', label: 'Accounts and staff' },
  { value: 'vendor', label: 'Vendors' },
  { value: 'business', label: 'Businesses' },
  { value: 'product', label: 'Products' },
  { value: 'order', label: 'Orders' },
  { value: 'payment', label: 'Refunds' },
  { value: 'payout', label: 'Payouts' },
  { value: 'review', label: 'Reviews' },
  { value: 'hub', label: 'Hubs' },
  { value: 'config', label: 'Settings' },
]
