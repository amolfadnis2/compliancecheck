import { describe, it, expect } from 'vitest'
import { LABOUR_CODE_RULES } from '@/lib/assessments/labour-code-rules'
import { STATE_WISE_COMPLIANCE_RULES } from '@/lib/pdf/state-wise-compliance-rules'
import { STATUTORY_HEALTH_COMPLIANCE_RULES } from '@/lib/pdf/statutory-health-compliance-rules'
import { FOOD_BUSINESS_CONFIG, LABOUR_CODE_CONFIG, POSH_CONFIG, STATE_WISE_CONFIG, STATUTORY_HEALTH_CONFIG } from '@/lib/pdf/report-configs'
import { FOOD_COMPLIANCE_RULES } from '@/lib/pdf/food-business-compliance-rules'
import { GST_COMPLIANCE_RULES } from '@/lib/assessments/gst-compliance-rules'
import { DPDP_COMPLIANCE_RULES } from '@/lib/pdf/dpdp-compliance-rules'
import { POSH_COMPLIANCE_RULES } from '@/lib/assessments/posh/posh-compliance-rules'
import { PHASE2_STATUTORY_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-2-statutory'
import { checkRules, namesOnlyReplacedLaw } from '../utils/law-references'

const RULE_SETS: [string, Record<string, { governmentRef: string }>][] = [
  ['Statutory Health', STATUTORY_HEALTH_COMPLIANCE_RULES],
  ['State-wise', STATE_WISE_COMPLIANCE_RULES],
  ['Labour Code', LABOUR_CODE_RULES],
  ['Food Business', FOOD_COMPLIANCE_RULES],
  ['DPDP', DPDP_COMPLIANCE_RULES],
  ['GST', GST_COMPLIANCE_RULES],
  ['POSH', Object.fromEntries(POSH_COMPLIANCE_RULES.map((r) => [r.questionId, r]))],
]

const CONFIGS = [STATUTORY_HEALTH_CONFIG, STATE_WISE_CONFIG, LABOUR_CODE_CONFIG, FOOD_BUSINESS_CONFIG, POSH_CONFIG]

describe('law references', () => {
  it.each(RULE_SETS)('%s: no replaced Act without its current law', (_name, rules) => {
    expect(checkRules(rules)).toEqual([])
  })

  it('flags a lone replaced Act', () => {
    expect(checkRules({ x: { governmentRef: 'Payment of Gratuity Act 1972, Section 4' } })).toEqual(['x'])
  })

  it('accepts a replaced Act named with the law in force', () => {
    expect(
      checkRules({ x: { governmentRef: 'Code on Social Security, 2020 - Section 53 (replaced the Payment of Gratuity Act, 1972)' } })
    ).toEqual([])
  })

  it.each(CONFIGS.map((c) => [c.assessmentTitle, c.legislation] as const))(
    '%s: the legislation list names laws in force',
    (_title, legislation) => {
      expect(legislation.filter(namesOnlyReplacedLaw)).toEqual([])
    }
  )

  it('Labour Code references point at the section that sets the duty', () => {
    const ref = (id: string) => LABOUR_CODE_RULES[id].governmentRef
    expect(ref('ss_1')).toMatch(/Section 3 and First Schedule/) // s.6 is the workers' board
    expect(ref('ss_7')).toMatch(/Section 113/) // registration; s.114 is schemes
    expect(ref('osh_7')).toMatch(/OSH Code 2020, Section 24\(1\)\(v\)/) // canteen
    expect(ref('osh_8')).toMatch(/OSH Code 2020, Section 59/) // inter-State migrants
    expect(ref('ir_6')).toMatch(/Section 2\(o\)/) // fixed term; 2(p) is "industry"
  })

  it('licence display and POSH references point at the provision that sets the duty', () => {
    const posh = (id: string) => POSH_COMPLIANCE_RULES.find((r) => r.questionId === id)!.governmentRef
    expect(FOOD_COMPLIANCE_RULES.fssai_displayed.governmentRef).toContain('Regulation 2.1.4(6)')
    expect(STATE_WISE_COMPLIANCE_RULES.FSSAI_02.governmentRef).toContain('Regulation 2.1.4(6)')
    expect(posh('POSH_ICC_007')).toMatch(/Rule 3$/) // member fees; rule 6 is complaints
    expect(posh('POSH_POL_006')).toContain('19(i)') // misconduct; 19(j) is report monitoring
    expect(posh('POSH_CMP_006')).not.toContain('19(f)') // 19(f) is giving information to the committee
  })

  it.each([
    ['DPDP', Object.values(DPDP_COMPLIANCE_RULES)],
    ['POSH', POSH_COMPLIANCE_RULES],
  ] as const)('%s: every reference is a legal provision or says "Good practice"', (_name, rules) => {
    const wrong = rules.filter(
      (r) =>
        /best practice|OWASP/i.test(r.governmentRef) ||
        !(/Section|Rule|Schedule/.test(r.governmentRef) || r.governmentRef.startsWith('Good practice'))
    )
    expect(wrong.map((r) => `${r.questionId}: ${r.governmentRef}`)).toEqual([])
  })

  it('GST: every reference names a section, rule or notification', () => {
    const wrong = Object.values(GST_COMPLIANCE_RULES).filter((r) => !/Section|Rule|Notification/.test(r.governmentRef))
    expect(wrong.map((r) => `${r.questionId}: ${r.governmentRef}`)).toEqual([])
  })

  it('GST: references that had the wrong clause point to the right one', () => {
    // Rule 59(6)(e), not (d), blocks GSTR-1 after DRC-01C (Notification 38/2023).
    expect(GST_COMPLIANCE_RULES.itc_3.governmentRef).toContain('Rule 59(6)(e)')
    // Section 74A replaces 73 and 74 from FY 2024-25 (Finance (No. 2) Act 2024).
    expect(GST_COMPLIANCE_RULES.ann_3.governmentRef).toContain('74A(8)')
    // Section 52(13) is about unanswered notices, not the three-year filing limit.
    expect(GST_COMPLIANCE_RULES.ret_4.governmentRef).not.toContain('52(13)')
  })

  it('the POSH definition, committee and fee references name the right provision', () => {
    const posh = (id: string) => POSH_COMPLIANCE_RULES.find((r) => r.questionId === id)!
    expect(posh('POSH_POL_002').governmentRef).toContain('Section 2(n)') // the five types; 3(2) lists circumstances
    expect(JSON.stringify(POSH_COMPLIANCE_RULES)).not.toMatch(/Rule 6 |Rule 6'|per Section 3|Section 3\(2\) requirements|all Section 3 harassment/)
    expect(STATE_WISE_COMPLIANCE_RULES.POSH_01.governmentRef).not.toContain('Rule 4') // local committee members
    expect(JSON.stringify(STATE_WISE_COMPLIANCE_RULES.GRATUITY_02)).toContain('Section 53(6)')
  })

  it('DPDP penalties match the Schedule for the section cited', () => {
    const tier = (ref: string) =>
      /8\(5\)/.test(ref) ? 250 : /8\(6\)|Section (5\(1\), )?9/.test(ref) ? 200 : /Section 10/.test(ref) ? 150 : 50
    const wrong = Object.values(DPDP_COMPLIANCE_RULES)
      .filter((r) => !r.penalty.includes(`Rs. ${tier(r.governmentRef)} Cr`))
      .map((r) => `${r.questionId}: ${r.penalty}`)
    expect(wrong).toEqual([])
    expect(STATE_WISE_COMPLIANCE_RULES.DPDP_01.penalty).toContain('Rs.50 Crore')
  })

  it.each([
    ['DPDP', Object.values(DPDP_COMPLIANCE_RULES)],
    ['POSH', POSH_COMPLIANCE_RULES],
  ] as const)('%s: good practice never carries a fine of its own', (_name, rules) => {
    const wrong = rules
      .filter((r) => r.governmentRef.startsWith('Good practice') && /Rs\.|fine|Section 26/i.test(r.penalty))
      .filter((r) => !r.penalty.startsWith('No separate penalty'))
      .map((r) => `${r.questionId}: ${r.penalty}`)
    expect(wrong).toEqual([])
  })

  it('GST demands name section 74A, which replaced 73 and 74 from FY 2024-25', () => {
    const penalties = [
      ...Object.values(GST_COMPLIANCE_RULES).map((r) => [r.questionId, r.penalty]),
      ...PHASE2_STATUTORY_QUESTIONS.map((q) => [q.id, q.gapTemplate.penaltyExposure]),
    ]
    expect(penalties.filter(([, p]) => /(Section|Sec|u\/s) 7[34]\b/.test(p) && !p.includes('74A'))).toEqual([])
  })
})
