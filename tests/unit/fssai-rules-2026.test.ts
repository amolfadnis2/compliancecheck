import { describe, it, expect } from 'vitest'
import { calculateApplicability, FOOD_BUSINESS_APPLICABILITY_QUESTIONS } from '@/lib/assessments/food-business-applicability'
import { ALL_FOOD_BUSINESS_QUESTIONS } from '@/lib/assessments/food-business-questions'
import { PHASE2_QUESTIONS } from '@/lib/assessments/state-wise-compliance-questions'
import { FOOD_COMPLIANCE_RULES } from '@/lib/pdf/food-business-compliance-rules'
import { FOOD_BUSINESS_CONFIG } from '@/lib/pdf/report-configs'
import { STATE_WISE_COMPLIANCE_RULES } from '@/lib/pdf/state-wise-compliance-rules'

const fssai = (annual_turnover: string, primary_business_format = 'restaurant_dine_in') =>
  calculateApplicability({ annual_turnover, primary_business_format }).find((r) => r.code === 'FSSAI')!

describe('FSSAI rules in force from 2026', () => {
  it('picks the licence type by the limits of 1 April 2026', () => {
    const expected: Record<string, string> = {
      below_20_lakh: 'FSSAI Registration',
      '20_lakh_to_1_5_cr': 'FSSAI Registration',
      '1_5_cr_to_5_cr': 'State Licence',
      '5_cr_to_50_cr': 'State Licence',
      above_50_cr: 'Central Licence',
    }
    const options = FOOD_BUSINESS_APPLICABILITY_QUESTIONS.find((q) => q.id === 'annual_turnover')!.options!
    expect(options.map((o) => o.value)).toEqual(Object.keys(expected))
    for (const [band, type] of Object.entries(expected)) expect(fssai(band).reason, band).toMatch(`${type} required`)
  })

  it('caterers need at least a State licence', () => {
    expect(fssai('below_20_lakh', 'catering').reason).toMatch('State Licence required: caterers')
    expect(fssai('above_50_cr', 'catering').reason).toMatch('Central Licence required')
  })

  it('GST still starts above Rs 20 lakh', () => {
    const gst = (t: string) => calculateApplicability({ annual_turnover: t }).find((r) => r.code === 'GST')!.applies
    expect(gst('below_20_lakh')).toBe(false)
    expect(gst('20_lakh_to_1_5_cr')).toBe(true)
  })

  it('no question, rule or deadline brings back the old limits or licence renewal', () => {
    const text = JSON.stringify([
      ALL_FOOD_BUSINESS_QUESTIONS.filter((q) => q.category === 'FSSAI'),
      Object.values(FOOD_COMPLIANCE_RULES).filter((r) => r.category === 'FSSAI'),
      PHASE2_QUESTIONS.filter((q) => q.id.startsWith('FSSAI_')),
      STATE_WISE_COMPLIANCE_RULES.FSSAI_01,
      STATE_WISE_COMPLIANCE_RULES.FSSAI_02,
      FOOD_BUSINESS_CONFIG.deadlines.filter((d) => d.item.includes('FSSAI')),
    ])
    expect(text).not.toMatch(/12 ?L|20 ?Cr|renew/i)
    expect(text).toMatch(/1\.5 crore/)
  })
})
