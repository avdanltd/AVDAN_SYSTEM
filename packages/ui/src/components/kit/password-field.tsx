'use client'

import { forwardRef, useState, type ComponentProps } from 'react'
import { Eye, EyeOff } from 'lucide-react'

import { Input } from '../ui/input'

/** Password input with a labelled, keyboard-reachable 44px show/hide control. */
export const PasswordField = forwardRef<HTMLInputElement, Omit<ComponentProps<'input'>, 'type'>>(
  function PasswordField({ className, ...props }, ref) {
    const [shown, setShown] = useState(false)
    return (
      <div className="relative">
        <Input ref={ref} type={shown ? 'text' : 'password'} className={`h-11 pr-12 ${className ?? ''}`} {...props} />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? 'Hide password' : 'Show password'}
          aria-pressed={shown}
          className="absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-md text-muted-foreground hover:text-foreground"
        >
          {shown ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
        </button>
      </div>
    )
  },
)
