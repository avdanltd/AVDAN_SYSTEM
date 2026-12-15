import { AlertCircle, Bell, CheckCircle2, Package, ShoppingBag, Truck } from 'lucide-react'

/** "5m ago", "2d ago", then a short date. */
export function formatAgo(iso: string): string {
  const d = new Date(iso)
  const mins = Math.floor((Date.now() - d.getTime()) / 60_000)
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d ago`
  return d.toLocaleDateString('en-NG', { month: 'short', day: 'numeric' })
}

export function notificationIcon(type: string) {
  if (type.includes('placed')) return <ShoppingBag className="h-4 w-4" />
  if (type.includes('deliver') || type.includes('completed')) return <CheckCircle2 className="h-4 w-4" />
  if (type.includes('pickup') || type.includes('transit') || type.includes('dispatch')) return <Truck className="h-4 w-4" />
  if (type.includes('accept') || type.includes('prepar')) return <Package className="h-4 w-4" />
  if (type.includes('reject') || type.includes('failed') || type.includes('cancel')) return <AlertCircle className="h-4 w-4" />
  return <Bell className="h-4 w-4" />
}
