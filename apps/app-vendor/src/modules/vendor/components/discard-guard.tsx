import { useRef, useState, type ReactNode } from 'react'
import { View } from 'react-native'
import { usePreventRemove, useRouter } from 'expo-router'
import { Btn, LinkBtn, Sheet, Txt } from '@avdan/mobile'

/**
 * Blocks leaving a form with unsaved edits and asks first. `sheet` must be rendered by the
 * screen; call `leave()` after a successful save to go back without the prompt.
 */
export function useDiscardGuard(dirty: boolean, what = 'your changes'): { sheet: ReactNode; leave: () => void } {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const repeatRef = useRef<(() => void) | null>(null)
  const disable = usePreventRemove(dirty, ({ repeat }) => {
    repeatRef.current = repeat
    setOpen(true)
  })

  const discard = () => {
    setOpen(false)
    const repeat = repeatRef.current
    repeatRef.current = null
    disable()
    if (repeat) repeat()
    else router.back()
  }

  const leave = () => {
    disable()
    router.back()
  }

  const sheet = (
    <Sheet visible={open} title="Discard changes?" onClose={() => setOpen(false)}>
      <Txt color="muted">You have not saved {what}. If you leave now they will be lost.</Txt>
      <Btn label="Discard changes" variant="danger" onPress={discard} />
      <View style={{ alignItems: 'center' }}>
        <LinkBtn label="Keep editing" size={15} onPress={() => setOpen(false)} />
      </View>
    </Sheet>
  )
  return { sheet, leave }
}
