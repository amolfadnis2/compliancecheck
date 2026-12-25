import { z } from 'zod'
import type { ConsentPayload } from '@/lib/consent/assessment-consent'
import { ASSESSMENT_CONSENT } from '@/lib/constants/consent'
import { ASSESSMENT_PRICES, isPaymentLive, type AssessmentType } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { validatePartnerStep, type PartnerContact } from '@/lib/partner/partner-store'

export type ContactDetails = {
  fullName: string
  email: string
  phone: string
  companyName: string
}

export type ContactErrors = Partial<Record<keyof ContactDetails | 'consent' | 'partner', string>>

const emailSchema = z.string().email()
const PHONE_RE = /^[6-9]\d{9}$/

export function validateContactDetails(
  d: ContactDetails,
  opts: {
    isPartner: boolean
    consentGiven: boolean
    partnerCheck?: (c: PartnerContact) => string | null
  }
): ContactErrors {
  const errors: ContactErrors = {}
  const n = normalizeContact(d)
  if (n.fullName.length < 2) errors.fullName = 'Name must be at least 2 characters'
  if (!emailSchema.safeParse(n.email).success) errors.email = 'Invalid email address'
  if (!PHONE_RE.test(n.phone)) errors.phone = 'Invalid Indian mobile number'
  if (n.companyName.length < 2) {
    errors.companyName = opts.isPartner ? 'Client company name is required' : 'Company name is required'
  }
  if (!opts.consentGiven) errors.consent = 'Please agree to the Terms and Privacy Policy to continue'
  if (opts.isPartner) {
    const check = opts.partnerCheck ?? validatePartnerStep
    const msg = check({ name: n.fullName, email: n.email, phone: n.phone })
    if (msg) errors.partner = msg
  }
  return errors
}

export function contactLabels(isPartner: boolean): Record<keyof ContactDetails, string> {
  return isPartner
    ? { fullName: 'Your name', email: 'Your email', phone: 'Your WhatsApp number', companyName: 'Client company name' }
    : { fullName: 'Full name', email: 'Email', phone: 'WhatsApp number', companyName: 'Company name' }
}

export function normalizeContact(d: ContactDetails): ContactDetails {
  let phone = d.phone.replace(/[\s-]/g, '')
  if (phone.startsWith('+91')) phone = phone.slice(3)
  phone = phone.replace(/^0+/, '')
  return {
    fullName: d.fullName.trim(),
    email: d.email.trim().toLowerCase(),
    phone,
    companyName: d.companyName.trim(),
  }
}

export type ConsentValue = { required: boolean; deadlineReminders: boolean; marketing: boolean }

export function toConsentPayload(v: ConsentValue): ConsentPayload | null {
  if (!v.required) return null
  return {
    version: ASSESSMENT_CONSENT.version,
    required: true,
    deadlineReminders: v.deadlineReminders,
    marketing: v.marketing,
  }
}

// What the contact step promises. Must match what happens next: the summary
// (score, critical gaps, top 3 action headlines) is free; the full report is
// paid (AssessmentSummary -> PaymentGate). The price comes from ASSESSMENT_PRICES.
export function contactStepPromise(type: AssessmentType): { free: string; paid: string | null; consent: string } {
  return {
    free: 'Free: your score, your critical gaps and your top 3 actions. No payment needed to see them.',
    paid: isPaymentLive(type)
      ? `Optional: the full report with a dated action plan and an official link for each action, ${formatPrice(ASSESSMENT_PRICES[type].amountPaise / 100)}.`
      : null,
    consent: 'Deadline reminders and product updates only if you tick those boxes below.',
  }
}

// How many of the four fields have something typed in: sent (as a number,
// never the values) with contact_step_abandoned.
export function countFilledContactFields(d: ContactDetails): number {
  return (['fullName', 'email', 'phone', 'companyName'] as const).filter((k) => d[k].trim().length > 0).length
}
