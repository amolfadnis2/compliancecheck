/**
 * Penalties and scope changed by the Jan Vishwas Act 2026, GST Notification
 * 04/2026, the EPF Scheme 2026 and the ESI (General) Regulations 2026. Guards against the superseded wording coming back.
 */
import { readdirSync, readFileSync } from 'fs'
import { describe, it, expect } from 'vitest'
import { APPLICABILITY_QUESTIONS } from '@/lib/assessments/auto-dealer/applicability-questions'
import { PHASE2_STATUTORY_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-2-statutory'
import { PHASE4_DEALER_SPECIFIC_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-4-dealer-specific'
import { computePhaseScores } from '@/lib/assessments/auto-dealer/rules-engine'
import { PHASE3_WORKSHOP_EHS_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-3-workshop-ehs'
import { PHASE2_QUESTIONS } from '@/lib/assessments/state-wise-compliance-questions'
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

describe('factory size, safety, accidents, boilers and pollution consent (OSH Code, OSH Central Rules 2026, Boilers Act 2025, G.S.R. 63(E))', () => {
  const workshop = (id: string) => PHASE3_WORKSHOP_EHS_QUESTIONS.find((x) => x.id === id)!
  const read = (path: string) => readFileSync(path, 'utf8')
  const blog = (slug: string) => read(`content/blog/${slug}.mdx`)

  it('a factory is 20 workers with power or 40 without, unless the state set its own number', () => {
    const stateWise = read('src/lib/assessments/state-wise-compliance-questions.ts')
    const texts = [
      STATE_WISE_COMPLIANCE_RULES.FACTORY_01.actionIfNonCompliant.join(' '),
      PHASE2_QUESTIONS.find((x) => x.id === 'FACTORY_01')!.helpText!,
      workshop('AD_P3_001').helpText!,
      q('AD_APP_011').gapTemplate.recommendation,
      blog('factory-licence-under-the-osh-code-thresholds-and-process'),
      blog('opening-your-first-factory-the-compliance-checklist'),
      blog('shops-and-establishments-vs-factory-licence-which-applies-to-you'),
    ]
    for (const t of texts) {
      expect(t).toMatch(/20 or more workers with power|20\+ workers (with|using) power/)
      expect(t).toMatch(/state.{0,60}own (number|law)/i)
    }
    for (const t of [...texts.slice(0, 4), stateWise, blog('shops-and-establishments-vs-factory-licence-which-applies-to-you')]) {
      expect(t).not.toMatch(/10\+ workers \(?(with|using)|10 workers \(with power\)|10 or more workers|20\+ (workers )?\(?without/)
    }
  })

  it('a Consent to Operate no longer expires every few years', () => {
    expect(STATE_WISE_COMPLIANCE_RULES.PCB_01.deadline).toMatch(/valid until cancelled/)
    expect(workshop('AD_P3_012').helpText).toMatch(/valid until cancelled/)
    const post = blog('pollution-board-consent-cte-cto-and-who-needs-them')
    expect(post).toMatch(/G\.S\.R\. 63\(E\)/)
    expect(post).not.toMatch(/1 to 5 years|renewed periodically|renewal is mandatory/)
    expect(blog('the-complete-compliance-checklist-for-manufacturing-smes-in-india')).not.toMatch(/commencing production; renewed periodically/)
  })

  it('unlicensed operation quotes the penalties in force', () => {
    for (const p of [STATE_WISE_COMPLIANCE_RULES.FACTORY_01.penalty, workshop('AD_P3_001').gapTemplate.penaltyExposure, q('AD_APP_011').gapTemplate.penaltyExposure, q('AD_P2_028').gapTemplate.penaltyExposure]) {
      expect(p).toMatch(/Rs\.2 lakh to Rs\.3 lakh.*s\.94/)
    }
    for (const p of [STATE_WISE_COMPLIANCE_RULES.PCB_01.penalty, workshop('AD_P3_012').gapTemplate.penaltyExposure]) {
      expect(p).toMatch(/18 months to 6 years.*s\.39D/)
    }
  })

  it('accident notices use the times in rule 7 of the OSH (Central) Rules, 2026', () => {
    const post = blog('reporting-a-workplace-accident-forms-deadlines-compensation')
    expect(post).toMatch(/within 12 hours/)
    expect(post).toMatch(/Form XI/)
    expect(post).not.toMatch(/24 (to|-) ?48 hours|24-48|under the \*\*Employees' Compensation Act\*\*/)
    expect(workshop('AD_P3_010').helpText).not.toMatch(/4 hours|Form 18/)
  })

  it('safety officer and welfare officer numbers come from the Code itself', () => {
    const post = blog('safety-officers-and-safety-committees-the-headcount-triggers')
    expect(post).toMatch(/Section 22\(2\)/)
    expect(post).toMatch(/250 or more/)
    for (const slug of ['opening-your-first-factory-the-compliance-checklist', 'crossing-50-employees-creche-canteen-and-what-else']) {
      expect(blog(slug)).toMatch(/\| Welfare officer \| 250\+/)
      expect(blog(slug)).not.toMatch(/welfare officer\**:? (becomes mandatory|requirement|\|)?[^\n(]{0,40}500/i)
    }
  })

  it('boilers are under the Boilers Act, 2025 and the OSH posts no longer wait for the Central rules', () => {
    expect(blog('boilers-lifts-and-pressure-vessels-certification-and-renewals')).not.toMatch(/Indian Boilers Act/)
    for (const slug of ['boilers-lifts-and-pressure-vessels-certification-and-renewals', 'opening-your-first-factory-the-compliance-checklist']) {
      expect(blog(slug)).toMatch(/Boilers Act, 2025/)
    }
    for (const slug of ['factory-licence-under-the-osh-code-thresholds-and-process', 'the-osh-code-what-changed-for-factories-and-sites', 'reporting-a-workplace-accident-forms-deadlines-compensation']) {
      expect(blog(slug)).not.toMatch(/expected around|still in progress through 2026/)
    }
  })
})

describe('final Central rules under the four Labour Codes (G.S.R. 342(E)-345(E), 8 May 2026)', () => {
  const posts = readdirSync('content/blog')
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => ({ f, text: readFileSync(`content/blog/${f}`, 'utf8') }))

  it('no post says the final Central rules are still awaited', () => {
    const stale =
      /final [Cc]entral (and state )?rules[^.|\n]{0,60}expected|final rules (were )?expected|(Central|central) rules (that are )?still being finali[sz]ed|Central rules pending|Expected around April 2026/
    expect(posts.filter((p) => stale.test(p.text)).map((p) => p.f)).toEqual([])
  })

  it('the Central rules post lists all four sets', () => {
    const post = posts.find((p) => p.f.startsWith('final-central-rules-vs'))!.text
    for (const no of [342, 343, 344, 345]) expect(post).toContain(`G.S.R. ${no}(E)`)
  })

  it('gives aggregators the contribution range that is in the Code', () => {
    const post = posts.find((p) => p.f.startsWith('gig-and-platform-workers'))!.text
    expect(post).toMatch(/1% to 2% of (its |their )?annual turnover/)
    expect(post).not.toMatch(/not fixed in the Code itself|still being finalised/)
  })
})

describe('the Labour Codes apply now; only old rules, not old Acts, carry on (S.O. 5319-5322(E); repeal and savings sections)', () => {
  const posts = readdirSync('content/blog')
    .filter((f) => f.endsWith('.mdx'))
    .map((f) => ({ f, text: readFileSync(`content/blog/${f}`, 'utf8') }))
  const post = (slug: string) => posts.find((p) => p.f.startsWith(slug))!.text

  it('no post says the Codes or their limits wait for a state to notify rules', () => {
    const wrong =
      /before (the Codes|the changes|they|they're|the Code's detailed provisions) (are|'re)? ?fully operational|Existing Acts, until your state notifies|(once|until) your (specific )?state(’s|'s)? (notifies|rules are notified)|depends on (your )?state('s)? (Code )?notification|continu\w+ (to )?(follow\w*|comply\w*)[^.|\n]{0,60}(pre-existing|Factories Act|BOCW Act)|older 100-worker threshold|(full|practical) enforcement (timelines? )?(depends on|depending on|varies|can vary)|practical applicability|(full|final) (operational effect|applicability) depends|most states have not (yet )?(fully )?(notified|done so)/i
    expect(posts.filter((p) => wrong.test(p.text)).map((p) => `${p.f}: ${p.text.match(wrong)![0]}`)).toEqual([])
  })

  it('says 300 workers is the standing orders limit now, and that it covers fewer businesses', () => {
    for (const slug of ['standing-orders-under', 'crossing-100', 'crossing-300', 'old-labour-acts']) {
      expect(post(slug)).toMatch(/300/)
    }
    expect(post('old-labour-acts')).not.toMatch(/bringing more establishments into scope|Broader applicability/)
    expect(post('standing-orders-under')).not.toMatch(/apply automatically|applies automatically/)
  })
})
