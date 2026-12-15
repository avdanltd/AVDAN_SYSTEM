import { create } from 'zustand'

export type PromptKind = 'save' | 'follow' | 'cart' | 'continue'

interface PromptState {
  kind: PromptKind | null
  open: (kind: PromptKind) => void
  close: () => void
}

/** Opens the guest sign-in prompt from anywhere (product heart, follow button, protected links). */
export const useSignInPrompt = create<PromptState>((set) => ({
  kind: null,
  open: (kind) => set({ kind }),
  close: () => set({ kind: null }),
}))
