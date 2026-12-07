import { normalizeIndianMobile } from '@/lib/identity/phone'

type Details = Record<string, unknown> | null | undefined

export type CheckoutPrefillRow = {
  user_details?: Details
  responses?: ({ userDetails?: Details } & Record<string, unknown>) | null
  company_details?: Details
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function firstString(sources: Details[], keys: string[]): string | undefined {
  for (const src of sources) {
    if (!src) continue
    for (const key of keys) {
      const v = src[key]
      if (typeof v === 'string' && v.trim()) return v.trim()
    }
  }
  return undefined
}

/**
 * Checkout email + WhatsApp prefill from a saved `assessments` row. Each type
 * keeps the contact step's details in its own place: `responses.userDetails`
 * (statutory health, food business, state-wise, labour code as contactEmail),
 * `user_details` (DPDP), `company_details.email` (legacy rows). Phone is
 * returned as the 10-digit number people type; `<PaymentGate>` normalises it.
 */
export function checkoutPrefillFromRow(row: CheckoutPrefillRow): { email?: string; phone?: string } {
  const sources = [row.responses?.userDetails, row.user_details, row.company_details]
  const out: { email?: string; phone?: string } = {}
  const email = firstString(sources, ['email', 'contactEmail'])
  if (email && EMAIL_RE.test(email)) out.email = email
  const phone = normalizeIndianMobile(firstString(sources, ['phone', 'phoneNumber', 'contactPhone']))
  if (phone) out.phone = phone.slice(2)
  return out
}
