/**
 * Penalties and scope changed by the Jan Vishwas Act 2026 and GST Notification
 * 04/2026. Guards against the superseded wording coming back.
 */
import { readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'
import { APPLICABILITY_QUESTIONS } from '@/lib/assessments/auto-dealer/applicability-questions'
import { PHASE2_STATUTORY_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-2-statutory'
import { PHASE4_DEALER_SPECIFIC_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-4-dealer-specific'
import { GST_COMPLIANCE_RULES } from '@/lib/assessments/gst-compliance-rules'
import { STATE_WISE_COMPLIANCE_RULES } from '@/lib/pdf/state-wise-compliance-rules'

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
