import { lgasForState, type AddressValue } from '@avdan/types'

export type AddressErrors = Partial<Record<'street' | 'city' | 'state' | 'lga', string>>

/**
 * Field-level problems with a pickup address. A completely blank address is allowed (nothing is
 * being set); a half-filled one is not. An LGA that does not belong to the chosen State is rejected.
 */
export function addressErrors(v: AddressValue): AddressErrors {
  const touched = Object.values(v).some((x) => x.trim() !== '')
  if (!touched) return {}
  const errors: AddressErrors = {}
  if (!v.street.trim()) errors.street = 'Enter the street number and name.'
  if (!v.city.trim()) errors.city = 'Enter the town or city.'
  if (!v.state) errors.state = 'Select a state.'
  if (!v.lga) errors.lga = 'Select a local government area.'
  else if (v.state && !lgasForState(v.state).includes(v.lga)) errors.lga = 'Select an LGA in your state.'
  return errors
}
