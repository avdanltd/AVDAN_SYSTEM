import { create } from 'zustand'

import type { ProductListing } from '../types'

interface QuickViewState {
  product: ProductListing | null
  open: (product: ProductListing) => void
  close: () => void
}

/** The product shown in the quick view dialog; opened from any product card. */
export const useQuickView = create<QuickViewState>((set) => ({
  product: null,
  open: (product) => set({ product }),
  close: () => set({ product: null }),
}))
