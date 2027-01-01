import { describe, it, expect } from 'vitest'
import { calculateExposure, recommendAssessment } from '@/lib/calculators/penalty-exposure/calculator'
import { PENALTY_RULES } from '@/lib/calculators/penalty-exposure/rules'
import { generatePenaltyPDF } from '@/lib/calculators/penalty-exposure/pdf-generator'
import type { BusinessInput } from '@/lib/calculators/penalty-exposure/types'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const base: BusinessInput = {
  state: 'Maharashtra', employeeCount: 50, industry: 'it', annualTurnoverCr: 5, processesPersonalData: true,
}
const ids = (over: Partial<BusinessInput>) => calculateExposure({ ...base, ...over }).current.map((r) => r.id)

describe('penalty calculator', () => {
  it('gives every rule a section, a secure official link and an action', () => {
    for (const r of PENALTY_RULES) {
      expect(r.governmentRef, r.id).toMatch(/Section/)
      expect(r.officialLink, r.id).toMatch(/^https:\/\//)
      expect(r.fix.length, r.id).toBeGreaterThan(10)
    }
  })

  it('applies the employee thresholds', () => {
    expect(ids({ employeeCount: 5 })).toEqual(expect.not.arrayContaining(['esi_not_paid', 'posh_no_committee', 'pf_not_paid']))
    expect(ids({ employeeCount: 10 })).toEqual(expect.arrayContaining(['esi_not_paid', 'gratuity_not_paid', 'posh_no_committee']))
    expect(ids({ employeeCount: 10 })).not.toContain('pf_not_paid')
    expect(ids({ employeeCount: 20 })).toContain('pf_not_paid')
    expect(ids({ employeeCount: 250 })).not.toContain('standing_orders')
    expect(ids({ employeeCount: 500 })).toContain('standing_orders')
  })

  it('keeps DPDP out of the penalties that can apply today', () => {
    const r = calculateExposure({ ...base, industry: 'edtech' })
    expect(r.current.some((p) => p.id.startsWith('dpdp'))).toBe(false)
    expect(r.upcoming.map((p) => p.id)).toEqual(['dpdp_security', 'dpdp_breach_notice', 'dpdp_children', 'dpdp_other'])
    expect(r.upcoming.every((p) => p.startsOn === '2027-05-13')).toBe(true)
    expect(calculateExposure({ ...base, processesPersonalData: false }).upcoming).toEqual([])
  })

  it('takes the headline fine from penalties that surely cover this kind of business', () => {
    expect(calculateExposure({ ...base, industry: 'manufacturing' }).highest?.maxFine).toBe(300_000)
    // Not the Rs 10 lakh FSSAI fine: s.63 covers only food businesses that need a licence, and most now need registration
    expect(calculateExposure({ ...base, industry: 'food' }).highest?.maxFine).toBe(300_000)
    expect(calculateExposure({ ...base, employeeCount: 1 }).highest?.id).toBe('wages_underpaid')
  })

  it('shows the PF, ESI and gratuity penalties set by Section 133 of the Code on Social Security', () => {
    const rule = (id: string) => PENALTY_RULES.find((r) => r.id === id)
    for (const id of ['pf_not_paid', 'esi_not_paid']) {
      expect(rule(id)?.maxFine).toBe(100_000)
      expect(rule(id)?.jail).toContain('1 to 3 years')
    }
    expect(rule('gratuity_not_paid')?.maxFine).toBe(50_000)
    expect(PENALTY_RULES.every((r) => r.fine !== null)).toBe(true)
  })

  it('caps the GST late fee by turnover', () => {
    const cap = (cr: number) => calculateExposure({ ...base, annualTurnoverCr: cr }).current.find((r) => r.id === 'gst_late_return')?.maxFine
    expect([cap(0.2), cap(1), cap(5)]).toEqual([2_000, 5_000, 10_000])
  })

  it('recommends one main assessment and never repeats it', () => {
    expect(recommendAssessment({ ...base, industry: 'food', employeeCount: 1 })).toBe(ASSESSMENT_TYPES.FOOD_BUSINESS)
    expect(recommendAssessment(base)).toBe(ASSESSMENT_TYPES.STATUTORY_HEALTH)
    expect(recommendAssessment({ ...base, employeeCount: 5 })).toBe(ASSESSMENT_TYPES.GST_COMPLIANCE)
    expect(recommendAssessment({ ...base, employeeCount: 5, annualTurnoverCr: 0.2 })).toBe(ASSESSMENT_TYPES.LABOUR_CODE)
    const r = calculateExposure(base)
    expect(r.otherAssessments).not.toContain(r.mainAssessment)
    expect(r.otherAssessments).toContain(ASSESSMENT_TYPES.GST_COMPLIANCE)
  })

  it('builds the PDF', () => {
    expect(generatePenaltyPDF(base, calculateExposure(base))).toMatch(/^data:application\/pdf/)
  })
})
