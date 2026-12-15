import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface SavedAddress {
  id: string
  street: string
  city: string
  state: string
  lga: string
  landmark: string
}

interface AddressesState {
  items: SavedAddress[]
  save: (a: Omit<SavedAddress, 'id'> & { id?: string }) => void
  remove: (id: string) => void
}

/**
 * The customer's saved delivery addresses. Held on this device until an address-book endpoint
 * exists; checkout reads them to prefill, so the shape matches the checkout address fields.
 */
export const useAddressesStore = create<AddressesState>()(
  persist(
    (set, get) => ({
      items: [],
      save: (a) => {
        const id = a.id ?? crypto.randomUUID()
        const next = { ...a, id }
        const exists = get().items.some((x) => x.id === id)
        set({ items: exists ? get().items.map((x) => (x.id === id ? next : x)) : [next, ...get().items] })
      },
      remove: (id) => set({ items: get().items.filter((x) => x.id !== id) }),
    }),
    { name: 'avdan_addresses' },
  ),
)
