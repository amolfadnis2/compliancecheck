import { ASSESSMENT_CONSENT } from '@/lib/constants/consent'
import { describe, it, expect, vi } from 'vitest'
import {
  validateContactDetails,
  contactLabels,
  normalizeContact,
  toConsentPayload,
  type ContactDetails,
} from '@/lib/assessments/contact-details'

const valid: ContactDetails = {
  fullName: 'Asha Rao',
  email: 'asha@example.com',
  phone: '9876543210',
  companyName: 'Acme Pvt Ltd',
}
const self = { isPartner: false, consentGiven: true }

describe('validateContactDetails', () => {
  it('accepts a valid self contact', () => {
    expect(validateContactDetails(valid, self)).toEqual({})
  })
  it('flags a short name', () => {
    expect(validateContactDetails({ ...valid, fullName: 'A' }, self)).toHaveProperty('fullName')
  })
  it('flags a bad email', () => {
    expect(validateContactDetails({ ...valid, email: 'x@' }, self)).toHaveProperty('email')
  })
  it('flags a phone not starting 6-9', () => {
    expect(validateContactDetails({ ...valid, phone: '5123456789' }, self)).toHaveProperty('phone')
  })
  it('flags an empty company', () => {
    expect(validateContactDetails({ ...valid, companyName: '' }, self)).toHaveProperty('companyName')
  })
  it('flags missing consent', () => {
    expect(validateContactDetails(valid, { ...self, consentGiven: false })).toHaveProperty('consent')
  })
  it('does not run partnerCheck for self', () => {
    const partnerCheck = vi.fn(() => 'x')
    expect(validateContactDetails(valid, { ...self, partnerCheck })).toEqual({})
    expect(partnerCheck).not.toHaveBeenCalled()
  })
  it('partner mode requires client company and runs partner validation', () => {
    const partnerCheck = vi.fn(() => 'Firm name is required')
    const errors = validateContactDetails(
      { ...valid, companyName: '' },
      { isPartner: true, consentGiven: true, partnerCheck }
    )
    expect(errors.companyName).toBeTruthy()
    expect(errors.partner).toBe('Firm name is required')
    expect(partnerCheck).toHaveBeenCalledWith({
      name: valid.fullName,
      email: valid.email,
      phone: valid.phone,
    })
  })
})

describe('contactLabels', () => {
  it('self labels', () => {
    expect(contactLabels(false)).toEqual({
      fullName: 'Full name',
      email: 'Email',
      phone: 'WhatsApp number',
      companyName: 'Company name',
    })
  })
  it('partner labels', () => {
    expect(contactLabels(true)).toEqual({
      fullName: 'Your name',
      email: 'Your email',
      phone: 'Your WhatsApp number',
      companyName: 'Client company name',
    })
  })
})

describe('normalizeContact', () => {
  it('normalises phone and email', () => {
    const n = normalizeContact({ ...valid, phone: ' +91 98765 43210 ', email: 'A@B.COM ' })
    expect(n.phone).toBe('9876543210')
    expect(n.email).toBe('a@b.com')
  })
  it('strips leading zero and trims text', () => {
    const n = normalizeContact({ ...valid, phone: '09876543210', fullName: ' Asha ' })
    expect(n.phone).toBe('9876543210')
    expect(n.fullName).toBe('Asha')
  })
})

describe('toConsentPayload', () => {
  it('returns null when the required box is not ticked', () => {
    expect(toConsentPayload({ required: false, deadlineReminders: true, marketing: true })).toBeNull()
  })
  it('returns a payload with the consent version when required', () => {
    expect(toConsentPayload({ required: true, deadlineReminders: true, marketing: false })).toEqual({
      version: ASSESSMENT_CONSENT.version,
      required: true,
      deadlineReminders: true,
      marketing: false,
    })
  })
})
