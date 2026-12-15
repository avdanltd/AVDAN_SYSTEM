'use client'

import { Check, Plus } from 'lucide-react'
import { cn } from '@avdan/ui'

import { useAuthStore } from '@/modules/auth/store/auth.store'
import { useSignInPrompt } from '@/modules/auth/store/sign-in-prompt.store'
import { useFollowingStore } from '@/modules/following/store/following.store'

/** Follow / Following for one store. Guests are asked to sign in first. */
export function FollowButton({ vendorId, name, className }: { vendorId: string; name: string; className?: string }) {
  const isSignedIn = useAuthStore((s) => s.isAuthenticated)
  const following = useFollowingStore((s) => s.ids.includes(vendorId))
  const toggle = useFollowingStore((s) => s.toggle)
  const openPrompt = useSignInPrompt((s) => s.open)
  const on = isSignedIn && following
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`${on ? 'Unfollow' : 'Follow'} ${name}`}
      onClick={() => (isSignedIn ? toggle(vendorId) : openPrompt('follow'))}
      className={cn(
        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-4 text-[0.9rem] font-bold transition-colors',
        on ? 'border-info bg-accent text-info' : 'border-border bg-background hover:border-info hover:text-info',
        className,
      )}
    >
      {on ? <Check className="h-4 w-4" aria-hidden /> : <Plus className="h-4 w-4" aria-hidden />}
      {on ? 'Following' : 'Follow'}
    </button>
  )
}
