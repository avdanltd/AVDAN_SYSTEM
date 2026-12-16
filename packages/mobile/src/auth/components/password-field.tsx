import type { ComponentProps } from 'react'

import { useDesign } from '../../design/context'
import { Field, SquareBtn } from '../../design/primitives'

type Props = Omit<ComponentProps<typeof Field>, 'secureTextEntry' | 'right'> & {
  show: boolean
  onToggle: () => void
  /** Colour of the eye while the password is hidden. */
  eyeColor?: 'ink' | 'muted'
}

/** A password field with the show/hide eye. */
export function PasswordField({ show, onToggle, eyeColor = 'ink', ...field }: Props) {
  const { t } = useDesign()
  return (
    <Field
      {...field}
      secureTextEntry={!show}
      right={<SquareBtn icon="eye" label={show ? 'Hide password' : 'Show password'} size={20} color={show ? t.blue : t[eyeColor]} onPress={onToggle} />}
    />
  )
}
