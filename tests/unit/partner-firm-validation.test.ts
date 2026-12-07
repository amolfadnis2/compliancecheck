import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/analytics/tracking', () => ({
  analytics: { registerPartnerContext: vi.fn() },
}))

import {
  setPartnerEnabled,
  setPartnerAttested,
  updatePartnerDetails,
  validatePartnerFirm,
  validatePartnerStep,
} from '@/lib/partner/partner-store'
import { PREPARER_DESIGNATIONS } from '@/lib/constants/india'

const designation = PREPARER_DESIGNATIONS[0].value

function reset() {
  setPartnerEnabled(false)
  setPartnerAttested(false)
  updatePartnerDetails({
    firmName: '', designation: '', preparerName: '', email: '', phone: '',
    website: '', city: '', logoUrl: '', brandColor: '',
  })
}

describe('validatePartnerFirm (Step 0: firm block + attestation, no contact)', () => {
  beforeEach(reset)

  it('passes when partner mode is off', () => {
    expect(validatePartnerFirm()).toBeNull()
  })

  it('asks for the firm name', () => {
    setPartnerEnabled(true)
    updatePartnerDetails({ designation })
    setPartnerAttested(true)
    expect(validatePartnerFirm()).toBe('Firm name is required')
  })

  it('asks for the designation', () => {
    setPartnerEnabled(true)
    updatePartnerDetails({ firmName: 'Rao & Associates' })
    setPartnerAttested(true)
    expect(validatePartnerFirm()).toBe('Please select your designation')
  })

  it('rejects a bad brand colour', () => {
    setPartnerEnabled(true)
    updatePartnerDetails({ firmName: 'Rao & Associates', designation, brandColor: 'blue' })
    setPartnerAttested(true)
    expect(validatePartnerFirm()).toBe('Use a hex colour like #1E40AF')
  })

  it('asks for the attestation', () => {
    setPartnerEnabled(true)
    updatePartnerDetails({ firmName: 'Rao & Associates', designation })
    expect(validatePartnerFirm()).toBe('Please confirm the details on the report are your own')
  })

  it('does not need the name / email asked later on the contact step', () => {
    setPartnerEnabled(true)
    updatePartnerDetails({ firmName: 'Rao & Associates', designation })
    setPartnerAttested(true)
    expect(validatePartnerFirm()).toBeNull()
    // ...which the full check at the contact step still requires
    expect(validatePartnerStep()).not.toBeNull()
    expect(validatePartnerStep({ name: 'Asha Rao', email: 'asha@rao.in' })).toBeNull()
  })
})
