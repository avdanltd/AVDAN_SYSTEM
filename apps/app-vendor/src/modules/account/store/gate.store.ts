import { create } from 'zustand'

/**
 * True while the signed-in store is suspended AND the vendor is outside the screens a suspended
 * store may still use (Profile, which holds Messages and Notifications). The query client reads
 * it, so a save from anywhere in the app is stopped before the request is sent. The server
 * rejects those writes as well; this only keeps the app honest and quick about it.
 */
export const useGateStore = create<{ readOnly: boolean; setReadOnly: (v: boolean) => void }>((set) => ({
  readOnly: false,
  setReadOnly: (readOnly) => set({ readOnly }),
}))

export const SUSPENDED_MESSAGE = 'Your store is suspended. You can view your records, but changes are paused.'

export class ReadOnlyError extends Error {
  constructor() {
    super(SUSPENDED_MESSAGE)
    this.name = 'ReadOnlyError'
  }
}
