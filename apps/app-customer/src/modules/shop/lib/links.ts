import { CONTACT_EMAILS } from '@avdan/types'

/** The public site that hosts the approved policy text. */
export const SITE_URL = 'https://avdanstore.com'

/** Where a new seller starts; the same env var the Home seller card reads. */
export const SELL_URL = process.env.EXPO_PUBLIC_VENDOR_URL ?? 'https://vendor.avdanstore.com/register'

export const SUPPORT_MAILTO = `mailto:${CONTACT_EMAILS.customer}`
export const SELLER_MAILTO = `mailto:${CONTACT_EMAILS.business}`
