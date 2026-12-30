/**
 * The single source of truth for AVDAN's legal documents (Terms of Service, Privacy Policy,
 * account deletion). Plain serialisable data: no JSX, no React.
 *
 * Consumed by the customer website (modules/legal) and by every mobile app (the LegalModal in
 * @avdan/mobile). To change wording, edit it HERE and bump `LEGAL_DOCS.updated` — nowhere else.
 *
 * Inline markup inside any string: **bold**, *italic* and [label](url). A url is `mailto:...`,
 * `https://...` or a site path such as `/delete-account` (the web app links it in-site, the mobile
 * apps open it on avdanstore.com).
 */
import { CONTACT_EMAILS } from './contact-emails'

export type LegalBlock = { type: 'p'; text: string } | { type: 'ul'; items: string[] }

export interface LegalSectionData {
  heading: string
  body: LegalBlock[]
}

export interface LegalDocument {
  title: string
  intro: LegalBlock[]
  sections: LegalSectionData[]
}

export type LegalDocKey = 'terms' | 'privacy' | 'delete'

const mail = `[${CONTACT_EMAILS.customer}](mailto:${CONTACT_EMAILS.customer})`

export const LEGAL_DOCS: { updated: string; documents: Record<LegalDocKey, LegalDocument> } = {
  updated: '22 November 2026',
  documents: {
    privacy: {
      title: 'Privacy Policy',
      intro: [
        {
          type: 'p',
          text: 'AVDAN Ltd (“AVDAN”, “we”) runs the AVDAN marketplace and delivery service at avdanstore.com and in the AVDAN customer, vendor and rider apps. This policy explains what personal information we collect, why, who we share it with, how long we keep it, and the choices you have. We handle your information in line with the Nigeria Data Protection Act 2023.',
        },
      ],
      sections: [
        {
          heading: 'What we collect',
          body: [
            { type: 'p', text: 'Depending on how you use AVDAN:' },
            {
              type: 'ul',
              items: [
                '**Everyone:** your name, email address, phone number, password (stored only as a one-way hash), and a device push-notification token.',
                '**Customers:** delivery addresses and, if you allow it, your device location to suggest an address and price delivery; your orders, payments status and reviews.',
                '**Vendors:** your business name, description, logo, pickup address and map location, product photos, and the bank account details you add to receive payouts.',
                '**Riders:** your delivery-proof photos, your payout bank account, and your location, including in the background while you are online and on a delivery, so dispatch and customers can see where an order is.',
              ],
            },
            {
              type: 'p',
              text: 'We do **not** see or store your card number: card payments are handled by our payment provider, Paystack.',
            },
          ],
        },
        {
          heading: 'Why we use it',
          body: [
            {
              type: 'ul',
              items: [
                'To create your account and sign you in, and to keep it secure.',
                'To take, route, deliver and pay for orders, and to pay vendors and riders.',
                'To tell you what is happening with an order (in-app, push and email).',
                'To show vendors near you and calculate delivery fees by distance.',
                'To prevent fraud and abuse, resolve disputes and moderate reviews.',
                'To meet our legal, tax and accounting duties.',
              ],
            },
          ],
        },
        {
          heading: 'What vendors and riders can see',
          body: [
            {
              type: 'p',
              text: "To protect customers, a vendor sees only the customer's name and order number, never their address, phone number or email. A rider receives the delivery address and contact details only when they need them to deliver.",
            },
          ],
        },
        {
          heading: 'Who we share it with',
          body: [
            {
              type: 'p',
              text: 'We do not sell your personal information. We share it only with service providers that help us run AVDAN, under their own privacy terms:',
            },
            {
              type: 'ul',
              items: [
                '**Paystack**: card and bank payments, and payouts to vendors and riders.',
                '**Cloud and hosting providers**: our servers and file storage for product and proof photos.',
                '**Email and push providers**: to send you order emails and notifications.',
                '**Mapping providers**: to show maps and routes.',
              ],
            },
            { type: 'p', text: 'We may also disclose information when the law requires it or to protect people from fraud or harm.' },
          ],
        },
        {
          heading: 'How long we keep it',
          body: [
            {
              type: 'p',
              text: 'We keep your account details while your account is open. Order, payment and payout records are kept for as long as Nigerian tax, accounting and dispute rules require, even after you delete your account; after deletion they no longer carry your name, email or phone number. Photos you upload for products are kept while the product is listed.',
            },
          ],
        },
        {
          heading: 'Your choices and rights',
          body: [
            {
              type: 'ul',
              items: [
                'You can see and correct your details in your profile.',
                'You can switch off location and notification permissions in your phone settings at any time.',
                'You can [delete your account](/delete-account) from the app or the website. We then remove your name, email, phone, payout bank details and notifications and you can no longer sign in.',
                `You can ask us for a copy of your data, or object to how we use it, by writing to ${mail}.`,
                'You may complain to the Nigeria Data Protection Commission if you believe we have mishandled your information.',
              ],
            },
          ],
        },
        {
          heading: 'Security',
          body: [
            {
              type: 'p',
              text: 'We protect your information with encryption in transit, hashed passwords and restricted access. No system is perfectly secure, so please use a strong password and keep it private.',
            },
          ],
        },
        {
          heading: 'Children',
          body: [{ type: 'p', text: 'AVDAN is not for children under 18 and we do not knowingly collect their information.' }],
        },
        {
          heading: 'Changes and contact',
          body: [
            {
              type: 'p',
              text: `If we change this policy we will update the date above and, for important changes, tell you in the app or by email. Questions? Write to ${mail}.`,
            },
          ],
        },
      ],
    },

    terms: {
      title: 'Terms of Service',
      intro: [
        {
          type: 'p',
          text: 'These terms govern your use of the AVDAN marketplace and delivery service. By creating an account or placing an order you agree to them. If you do not agree, please do not use AVDAN.',
        },
      ],
      sections: [
        {
          heading: 'Who we are',
          body: [
            {
              type: 'p',
              text: "AVDAN Ltd operates a marketplace that connects customers with independent vendors, riders and hubs. Vendors are independent sellers; AVDAN collects the customer's payment and holds it until the order is delivered and the delivery code is confirmed. Vendor and rider earnings are then released after a 24-hour period, unless there is a dispute.",
            },
          ],
        },
        {
          heading: 'Accounts',
          body: [
            {
              type: 'ul',
              items: [
                'You must be 18 or older and give accurate information.',
                'Keep your password private. You are responsible for activity on your account.',
                'Vendor and rider accounts are approved by AVDAN and may be suspended if these terms or our standards are not met.',
              ],
            },
          ],
        },
        {
          heading: 'Orders and payment',
          body: [
            {
              type: 'ul',
              items: [
                'Prices are in Naira. The price you pay includes delivery, shown before you pay.',
                'Payment is processed by Paystack. Your order goes to the vendor once payment is confirmed.',
                'If a vendor rejects or cannot fulfil an order, you are refunded to your original payment method.',
                'Give the delivery code to the rider only when you have received your order.',
              ],
            },
          ],
        },
        {
          heading: 'Cancellations, refunds and disputes',
          body: [
            {
              type: 'p',
              text: 'You can ask to cancel an order through the customer-service channel shown in the app. Cancelling before the vendor accepts the order carries no AVDAN cancellation charge; after that we assess the request fairly, based on how far the order has gone. Vendors are expected to confirm an order within 15 minutes. If a vendor cannot supply an item, the order is cancelled and refunded. If something is wrong with a paid order (not delivered, damaged, not as described) raise a dispute and our team will review it. Refund decisions are made by AVDAN based on the evidence available.',
            },
          ],
        },
        {
          heading: 'Vendors',
          body: [
            {
              type: 'ul',
              items: [
                'List only products you are entitled to sell, with accurate descriptions and genuine photos. AVDAN may review, edit the category of, reject or remove listings.',
                'Prices shown to customers are set by AVDAN once approved; you are paid the price you asked for, less any agreed fees.',
                'Do not contact customers outside AVDAN or try to take orders off the platform.',
              ],
            },
          ],
        },
        {
          heading: 'Riders',
          body: [
            {
              type: 'p',
              text: 'Riders deliver orders safely and on time, follow the pickup, hub and delivery steps, use the delivery code correctly, and keep their location sharing on while delivering.',
            },
          ],
        },
        {
          heading: 'Reviews and content',
          body: [
            {
              type: 'p',
              text: 'Reviews must be honest and about a real order. Abusive, false, spam or unlawful content is not allowed. Anyone can report a review, and we hide content that breaks these rules. We aim to look at reports within 24 hours.',
            },
          ],
        },
        {
          heading: 'Prohibited use',
          body: [
            {
              type: 'ul',
              items: [
                'Fraud, fake orders or reviews, or attempts to bypass payment or the delivery code.',
                'Selling illegal, counterfeit or unsafe goods.',
                'Harassing others, or interfering with or attacking the service.',
              ],
            },
          ],
        },
        {
          heading: 'Our responsibility',
          body: [
            {
              type: 'p',
              text: 'We work to keep AVDAN available and accurate, but we cannot promise it will always be uninterrupted. To the extent the law allows, AVDAN is not liable for indirect losses, and our liability for any order is limited to the amount you paid for it. Nothing here limits rights you have under Nigerian consumer-protection law.',
            },
          ],
        },
        {
          heading: 'Ending your account',
          body: [
            {
              type: 'p',
              text: 'You can [delete your account](/delete-account) at any time. We may suspend or close accounts that break these terms.',
            },
          ],
        },
        {
          heading: 'Changes, law and contact',
          body: [
            {
              type: 'p',
              text: `We may update these terms and will update the date above; continuing to use AVDAN means you accept the changes. These terms are governed by the laws of the Federal Republic of Nigeria. Questions? Write to ${mail}.`,
            },
          ],
        },
      ],
    },

    delete: {
      title: 'Delete your AVDAN account',
      intro: [
        {
          type: 'p',
          text: 'You can delete your AVDAN account yourself, from the app or from this website. This page explains how, what is removed, and what we keep.',
        },
      ],
      sections: [
        {
          heading: 'How to delete your account',
          body: [
            {
              type: 'p',
              text: '**In the app (customer, vendor or rider):** open *Profile*, choose *Delete account*, enter your password and confirm.',
            },
            {
              type: 'p',
              text: '**On the website (customers):** sign in, open [Profile](/profile), scroll to *Delete account*, enter your password and confirm.',
            },
            {
              type: 'p',
              text: `Can't sign in? Email ${mail} from the address on your account, with the subject “Delete my account”. We will verify it is you and delete the account.`,
            },
          ],
        },
        {
          heading: 'What is removed',
          body: [
            {
              type: 'ul',
              items: [
                'Your name, email address and phone number.',
                'Your notifications and device push token.',
                "For vendors and riders: your payout bank account details. A vendor's store is taken off the marketplace.",
                'Your ability to sign in. This cannot be undone.',
              ],
            },
          ],
        },
        {
          heading: 'What we keep, and why',
          body: [
            {
              type: 'p',
              text: 'Order, payment and payout records are kept as the law requires for tax, accounting and dispute purposes. After deletion they no longer carry your name, email or phone number, and reviews you wrote show as written by “Deleted user”.',
            },
          ],
        },
        {
          heading: 'When we cannot delete yet',
          body: [
            {
              type: 'p',
              text: "To protect you and others we can't delete an account while an order is still in progress, or while a vendor's or rider's wallet still holds money or a withdrawal is pending. Finish the orders and withdraw your earnings first, then delete. Staff accounts are removed by an AVDAN admin.",
            },
          ],
        },
      ],
    },
  },
}

/** Anchor id for a section heading (used by the web contents list and the mobile scroll-to). */
export const legalSlug = (heading: string): string =>
  heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

export type InlineSegment =
  | { kind: 'text'; text: string }
  | { kind: 'bold'; text: string }
  | { kind: 'italic'; text: string }
  | { kind: 'link'; text: string; href: string }

const INLINE = /\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g

/** Splits a legal string into text / bold / italic / link segments. Shared by web and mobile. */
export function parseLegalInline(input: string): InlineSegment[] {
  const out: InlineSegment[] = []
  let last = 0
  for (const m of input.matchAll(INLINE)) {
    const at = m.index ?? 0
    if (at > last) out.push({ kind: 'text', text: input.slice(last, at) })
    if (m[1] !== undefined) out.push({ kind: 'bold', text: m[1] })
    else if (m[2] !== undefined) out.push({ kind: 'italic', text: m[2] })
    else out.push({ kind: 'link', text: m[3] ?? '', href: m[4] ?? '' })
    last = at + m[0].length
  }
  if (last < input.length) out.push({ kind: 'text', text: input.slice(last) })
  return out
}
