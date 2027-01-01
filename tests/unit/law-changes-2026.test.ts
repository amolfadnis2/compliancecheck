/**
 * Penalties and scope changed by the Jan Vishwas Act 2026, GST Notification
 * 04/2026, the EPF Scheme 2026 and the ESI (General) Regulations 2026. Guards against the superseded wording coming back.
 */
import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'
import { APPLICABILITY_QUESTIONS } from '@/lib/assessments/auto-dealer/applicability-questions'
import { PHASE2_STATUTORY_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-2-statutory'
import { PHASE4_DEALER_SPECIFIC_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-4-dealer-specific'
import { computePhaseScores } from '@/lib/assessments/auto-dealer/rules-engine'
import type { ApplicabilityProfile } from '@/types/auto-dealer'
import { GST_COMPLIANCE_RULES } from '@/lib/assessments/gst-compliance-rules'
import { STATE_WISE_COMPLIANCE_RULES } from '@/lib/pdf/state-wise-compliance-rules'
import { STATUTORY_HEALTH_COMPLIANCE_RULES } from '@/lib/pdf/statutory-health-compliance-rules'
import { FOOD_COMPLIANCE_RULES } from '@/lib/pdf/food-business-compliance-rules'
import { LABOUR_CODE_RULES } from '@/lib/assessments/labour-code-rules'
import { ESI_LATE_PENALTY, PF_LATE_PENALTY } from '@/lib/constants/statutory-penalties'

const dealer = [...APPLICABILITY_QUESTIONS, ...PHASE2_STATUTORY_QUESTIONS, ...PHASE4_DEALER_SPECIFIC_QUESTIONS]
const q = (id: string) => dealer.find((x) => x.id === id)!

describe('2026 law changes', () => {
  it('Auto Dealer shows the amended penalties', () => {
    expect(q('AD_P4_019').gapTemplate.penaltyExposure).toMatch(/improvement notice.*Rs\.5 lakh.*Rs\.25 lakh to Rs\.50 lakh/)
    for (const id of ['AD_P4_001', 'AD_P4_003', 'AD_P4_004']) {
      expect(q(id).gapTemplate.penaltyExposure).toMatch(/s\.177: recorded warning first, then Rs\.500 to Rs\.1,500/)
    }
    expect(q('AD_P4_005').gapTemplate.penaltyExposure).toMatch(/15 times the annual road tax.*s\.192B/)
    expect(q('AD_APP_021').helpText).toMatch(/30 or more workers/)
  })

  it('e-invoicing covers reverse-charge self-invoices and import of services from 1 January 2027', () => {
    const texts = [
      GST_COMPLIANCE_RULES.inv_3.actionIfNonCompliant.join(' '),
      GST_COMPLIANCE_RULES.inv_3.actionIfCompliant,
      GST_COMPLIANCE_RULES.rcm_2.actionIfNonCompliant.join(' '),
      GST_COMPLIANCE_RULES.rcm_2.actionIfCompliant,
      STATE_WISE_COMPLIANCE_RULES.GST_03.actionIfNonCompliant.join(' '),
      STATE_WISE_COMPLIANCE_RULES.GST_03.actionIfCompliant,
      q('AD_P2_018').gapTemplate.recommendation,
      q('AD_P2_025').gapTemplate.recommendation,
    ]
    for (const t of texts) expect(t).toMatch(/1 Jan(uary)? 2027.*import of services|import of services.*1 Jan(uary)? 2027/)
  })

  it('the e-invoicing post agrees with the reports on self-invoices and import of services', () => {
    const post = readFileSync('content/blog/e-invoicing-applicability-and-the-30-day-irp-rule.mdx', 'utf8')
    expect(post).toMatch(/Self-invoice for a reverse-charge purchase.*Yes, from 1 January 2027/)
    expect(post).toMatch(/Import of services \|.*Yes, from 1 January 2027/)
  })

  it('old-return advice warns that ITC for 2025-26 and earlier has lapsed', () => {
    for (const id of ['ret_1', 'ret_4']) {
      expect(GST_COMPLIANCE_RULES[id].actionIfNonCompliant.join(' ')).toMatch(/16\(4\).*2025-26 and earlier.*30 November 2026/)
    }
  })
})

describe('changes confirmed on 1 January 2027', () => {
  it('GST reports carry the 1 April 2027 filing limit, late-fee relief and blocked-credit changes', () => {
    expect(GST_COMPLIANCE_RULES.ret_4.deadline).toMatch(/31 March 2027.*30 November after the financial year/)
    expect(GST_COMPLIANCE_RULES.ret_1.actionIfNonCompliant.join(' ')).toMatch(/From 1 April 2027, no CGST late fee.*does not cover GSTR-1/)
    expect(GST_COMPLIANCE_RULES.itc_5.actionIfNonCompliant.join(' ')).toMatch(/From 1 April 2027, outdoor catering, life and health insurance/)
    expect(JSON.stringify(GST_COMPLIANCE_RULES)).not.toMatch(/recommended waiving/)
  })

  it('Auto Dealer asks about used vehicles without changing the score of reports finished earlier', () => {
    const used = q('AD_P4_021')
    expect(used.source).toMatch(/G\.S\.R\. 1059\(E\)/)
    const score = (responses: Record<string, string>) =>
      computePhaseScores({} as ApplicabilityProfile, [{ ...q('AD_P4_001') }, used], responses).find((s) => s.phase === 4)!.score
    expect(score({ AD_P4_001: 'yes' })).toBe(100)
    expect(score({ AD_P4_001: 'yes', AD_P4_021: 'not_applicable' })).toBe(100)
    expect(score({ AD_P4_001: 'yes', AD_P4_021: 'no' })).toBeLessThan(100)
  })

  it('the GST posts no longer call the Acts pending', () => {
    for (const slug of ['gst-amendment-bills-2026-what-changes-for-small-businesses', 'igst-amendment-bill-2026-export-of-services', 'cgst-amendment-bill-2026-clause-by-clause-for-tax-professionals']) {
      const post = readFileSync(`content/blog/${slug}.mdx`, 'utf8')
      expect(post).not.toMatch(/pending (as of|in the Lok Sabha|in Parliament)|if (it is )?enacted/i)
      expect(post).toMatch(/31 December 2026/)
    }
  })
})

describe('PF, ESI, gratuity and FSSAI penalties', () => {
  const OLD = /14B|5-25%|up to 25%|Twice the contribution|Rs\.20,000|Rs\. 5,000 - Rs\. 25,000/
  const reportRules = {
    ...STATUTORY_HEALTH_COMPLIANCE_RULES,
    ...FOOD_COMPLIANCE_RULES,
    ...LABOUR_CODE_RULES,
    EPF_01: STATE_WISE_COMPLIANCE_RULES.EPF_01,
    EPF_02: STATE_WISE_COMPLIANCE_RULES.EPF_02,
    EPF_03: STATE_WISE_COMPLIANCE_RULES.EPF_03,
    ESI_01: STATE_WISE_COMPLIANCE_RULES.ESI_01,
    ESI_02: STATE_WISE_COMPLIANCE_RULES.ESI_02,
    GRATUITY_01: STATE_WISE_COMPLIANCE_RULES.GRATUITY_01,
    FSSAI_01: STATE_WISE_COMPLIANCE_RULES.FSSAI_01,
  }

  it('gives the current monthly damages for late PF and ESI', () => {
    for (const id of ['pf_2', 'epf_contributions_timely', 'EPF_02', 'ss_2']) {
      expect(reportRules[id as keyof typeof reportRules].penalty).toBe(PF_LATE_PENALTY)
    }
    for (const id of ['esi_2', 'esi_contributions_timely', 'ESI_02']) {
      expect(reportRules[id as keyof typeof reportRules].penalty).toBe(ESI_LATE_PENALTY)
    }
    expect(q('AD_P2_006').gapTemplate.penaltyExposure).toBe(PF_LATE_PENALTY)
    expect(q('AD_P2_008').gapTemplate.penaltyExposure).toContain(ESI_LATE_PENALTY)
  })

  it('no report line brings back the replaced rates', () => {
    for (const [id, rule] of Object.entries(reportRules)) {
      if (/^(pf|epf|esi|gratuity|ss|fssai)_/i.test(id)) expect(rule.penalty, id).not.toMatch(OLD)
    }
    for (const x of PHASE2_STATUTORY_QUESTIONS.filter((x) => ['epf', 'esi', 'gratuity'].includes(x.complianceArea))) {
      expect(x.gapTemplate.penaltyExposure, x.id).not.toMatch(OLD)
    }
  })
})

describe('Labour Code fines and wage due dates', () => {
  it('uses the monthly wage due date in Code on Wages s.17', () => {
    expect(LABOUR_CODE_RULES.wages_2.deadline).toContain('by the 7th of the next month')
    for (const rule of Object.values(LABOUR_CODE_RULES)) expect(rule.deadline, rule.questionId).not.toMatch(/10th/)
  })

  it('quotes the fines in the Gazette texts', () => {
    expect(LABOUR_CODE_RULES.wages_1.penalty).toContain('s.54(1)(a)')
    expect(LABOUR_CODE_RULES.wages_2.penalty).toContain('Rs.20,000')
    expect(LABOUR_CODE_RULES.osh_2.penalty).toContain('Rs.2 lakh to Rs.3 lakh (s.94)')
    expect(LABOUR_CODE_RULES.ir_1.penalty).toContain('s.86(20)')
    expect(LABOUR_CODE_RULES.ir_5.penalty).toContain('Rs.50,000 to Rs.1 lakh')
  })

  it('quotes Code on Social Security s.133', () => {
    expect(LABOUR_CODE_RULES.ss_1.penalty).toContain('1 to 3 years and a Rs.1 lakh fine')
    expect(LABOUR_CODE_RULES.ss_4.penalty).toContain('s.133(g)')
    expect(LABOUR_CODE_RULES.ss_6.penalty).toContain('up to 6 months')
    expect(LABOUR_CODE_RULES.ss_8.penalty).toContain('s.133(m)')
  })
})
