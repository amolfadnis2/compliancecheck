import { z } from 'zod'
import type { ConsentPayload } from '@/lib/consent/assessment-consent'
import { ASSESSMENT_CONSENT } from '@/lib/constants/consent'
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
