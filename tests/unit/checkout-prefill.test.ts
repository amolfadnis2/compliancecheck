import { describe, it, expect } from 'vitest'
import { checkoutPrefillFromRow } from '@/lib/payment/checkout-prefill'

describe('checkoutPrefillFromRow', () => {
  it('reads statutory health / food business / state-wise rows (responses.userDetails)', () => {
    expect(checkoutPrefillFromRow({
      responses: { userDetails: { email: ' Asha@Example.com ', phone: '9876543210' } },
    })).toEqual({ email: 'Asha@Example.com', phone: '9876543210' })
  })

  it('reads labour code rows (contactEmail)', () => {
    expect(checkoutPrefillFromRow({
      responses: { userDetails: { contactEmail: 'hr@acme.in', phone: '+91 98765 43210' } },
    })).toEqual({ email: 'hr@acme.in', phone: '9876543210' })
  })

  it('reads state-wise rows that kept phoneNumber', () => {
    expect(checkoutPrefillFromRow({
      responses: { userDetails: { email: 'a@b.com', phoneNumber: '919876543210' } },
    })).toEqual({ email: 'a@b.com', phone: '9876543210' })
  })

  it('reads DPDP rows (user_details)', () => {
    expect(checkoutPrefillFromRow({
      user_details: { email: 'dpo@acme.in', phone: '8765432109' },
      responses: { answers: {} },
    })).toEqual({ email: 'dpo@acme.in', phone: '8765432109' })
  })

  it('falls back to company_details.email on legacy rows', () => {
    expect(checkoutPrefillFromRow({ company_details: { email: 'old@acme.in' } })).toEqual({ email: 'old@acme.in' })
  })

  it('returns nothing for an old DPDP row saved without contact details', () => {
    expect(checkoutPrefillFromRow({ user_details: { state: 'Karnataka' }, responses: {} })).toEqual({})
    expect(checkoutPrefillFromRow({})).toEqual({})
  })

  it('drops values that are not a usable email or Indian mobile', () => {
    expect(checkoutPrefillFromRow({
      responses: { userDetails: { email: 'not-an-email', phone: '12345' } },
    })).toEqual({})
  })
})
