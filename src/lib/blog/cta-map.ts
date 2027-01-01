/**
 * Blog CTA map — the single place that decides, for every blog post:
 *   - which assessment its top / inline / end CTAs promote,
 *   - which free calculator (if any) it links to,
 *   - which topic cluster (hub page + "Related guides") it belongs to.
 *
 * Built from these topic rules (first match wins), then hand-reviewed:
 *   POSH posts -> POSH; auto-dealer posts -> Auto Dealer; restaurant / food
 *   posts -> Food Business; GST posts -> GST Compliance; DPDP posts -> DPDP;
 *   Professional Tax, state licences and registers, fire / pollution consent,
 *   MSME payments, investor diligence -> State-wise; leave, PF/ESI, gratuity,
 *   overtime, final settlement, canteen / creche, contract labour, Labour Code
 *   mapping -> Labour Code; everything else -> Statutory Health.
 *
 * To change a post's CTA, edit its line below. A post missing from this map
 * still gets CTAs (from its `relatedAssessment` frontmatter), but
 * tests/unit/blog-cta-map.test.ts fails until it is added here.
 */

import { ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'

export type BlogCluster =
  | 'labour-codes'
  | 'payroll-pf-esi'
  | 'posh'
  | 'state-compliance'
  | 'dpdp'
  | 'food-business'
  | 'auto-dealers'
  | 'business-compliance'
  | 'gst'

export type BlogCalculator =
  | 'gratuity'
  | 'pf'
  | 'pf-esi-pt'
  | 'ctc'
  | 'penalty'
  | 'gst'
  | 'gst-registration'
  | 'gst-late-fee'

/**
 * Post-specific CTA copy, tied to the question the reader searched for.
 * Replaces the generic "Check if your business complies with ..." text in the
 * top and inline CTAs. Every post has one. Only promise what the linked
 * assessment checks (tests/unit/blog-cta-map.test.ts).
 */
export interface BlogCtaHook {
  /** Bold line: a question in the reader's own terms. */
  question: string
  /** Link / button text. Keep it short; no trailing arrow. */
  action: string
}

export interface BlogCtaEntry {
  assessment: AssessmentType
  cluster: BlogCluster
  calculator?: BlogCalculator
  hook?: BlogCtaHook
}

export const BLOG_CALCULATORS: Record<BlogCalculator, { href: string; name: string; blurb: string }> = {
  gratuity: {
    href: '/calculator/gratuity',
    name: 'Gratuity Calculator',
    blurb: 'Work out the gratuity due to an employee from their salary and years of service.',
  },
  pf: {
    href: '/calculator/pf',
    name: 'PF Calculator',
    blurb: "Project an employee's EPF balance and EPS pension, including salary hikes.",
  },
  'pf-esi-pt': {
    href: '/calculator/pf-esi-pt',
    name: 'PF, ESI & Professional Tax Calculator',
    blurb: 'Check whether PF and ESI apply and see the monthly employee and employer cost per employee, by state.',
  },
  ctc: {
    href: '/calculator/ctc',
    name: 'CTC Calculator',
    blurb: 'Break a CTC down into take-home pay, PF, ESI, professional tax and income tax.',
  },
  penalty: {
    href: '/calculators/compliance-penalty-calculator',
    name: 'Compliance Penalty Calculator',
    blurb: 'See which penalties can apply to your business, and work out PF and ESIC late payment interest and damages.',
  },
  gst: {
    href: '/calculator/gst',
    name: 'GST Calculator',
    blurb: 'Add or remove GST at any slab and split it into CGST + SGST or IGST.',
  },
  'gst-registration': {
    href: '/calculator/gst-registration',
    name: 'GST Registration & Composition Checker',
    blurb: 'Check whether you must register in your state, whether composition fits, and whether e-invoice and GSTR-9 / 9C apply.',
  },
  'gst-late-fee': {
    href: '/calculator/gst-late-fee',
    name: 'GST Late Fee & Interest Calculator',
    blurb: 'Work out the late fee and interest on a delayed GSTR-3B, GSTR-1, GSTR-4 or GSTR-9, and whether it is time-barred.',
  },
}

const SH = ASSESSMENT_TYPES.STATUTORY_HEALTH
const LC = ASSESSMENT_TYPES.LABOUR_CODE
const DPDP = ASSESSMENT_TYPES.DPDP
const SW = ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE
const FOOD = ASSESSMENT_TYPES.FOOD_BUSINESS
const POSH = ASSESSMENT_TYPES.POSH
const AUTO = ASSESSMENT_TYPES.AUTO_DEALER
const GST = ASSESSMENT_TYPES.GST_COMPLIANCE

export const BLOG_CTA_MAP: Record<string, BlogCtaEntry> = {
  '29-acts-into-4-codes-the-complete-mapping-table': {
    assessment: LC,
    cluster: 'labour-codes',
    calculator: 'penalty',
    hook: {
      question: 'Mapped the 29 Acts? Now check which Labour Code rules your business meets: wages, PF, ESI, gratuity, working hours, standing orders.',
      action: 'Run the free Labour Code check',
    },
  },
  'anti-bribery-obligations-when-you-deal-with-government-buyers': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Selling to government? Check that your own PF, ESI, Professional Tax, gratuity and bonus are in order.',
      action: 'Run the free Statutory Health check',
    },
  },
  'anti-retaliation-the-posh-obligation-nobody-documents': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Would your POSH policy, training and committee records stand up if a complaint came in tomorrow?',
      action: 'Run the free POSH check',
    },
  },
  'appointment-letters-are-now-mandatory-for-every-employee': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Appointment letters sorted? Check the rest: 50% wages rule, 2-day final settlement, overtime and more.',
      action: 'Run the free Labour Code check',
    },
  },
  'apprentices-act-penalties-2026-what-employers-must-do': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Counting apprentices? Check wages, social security and working conditions for the rest of your team too.',
      action: 'Check your Labour Code readiness',
    },
  },
  'are-you-a-significant-data-fiduciary': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Significant or not, every business needs consent records, a breach plan and a privacy notice. Do you have them?',
      action: 'Run the free DPDP check',
    },
  },
  'bocw-cess-and-construction-worker-registration': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Running sites with contract workers? Check PF, ESI, Professional Tax and the other rules in your state.',
      action: 'Run the free State-wise check',
    },
  },
  'boilers-lifts-and-pressure-vessels-certification-and-renewals': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Certificates up to date? Check your factory licence, pollution consent and labour registrations too.',
      action: 'Run the free State-wise check',
    },
  },
  'books-of-account-what-to-keep-and-for-how-many-years': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Keeping the books long enough? Check your wage registers, GST filings and state records as well.',
      action: 'Run the free State-wise check',
    },
  },
  'building-a-posh-policy-that-isnt-boilerplate': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'A policy is one part of POSH. Are your committee, training records and annual report in place too?',
      action: 'Run the free POSH check',
    },
  },
  'ca-vs-labour-consultant-vs-compliance-platform-who-does-what': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Before you hire anyone: do you know which PF, ESI, Professional Tax, gratuity and bonus gaps you have?',
      action: 'Run the free Statutory Health check',
    },
  },
  'canteen-creche-and-restroom-thresholds-explained': {
    assessment: LC,
    cluster: 'business-compliance',
    hook: {
      question: 'Crossed 100 workers, counting contract staff? Check your canteen duty and the other Labour Code obligations that switch on with headcount.',
      action: 'Run the free Labour Code check',
    },
  },
  'cctv-biometric-attendance-and-employee-monitoring-under-dpdp': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Using CCTV or biometric attendance? Check your notices, access controls and retention against the DPDP Act.',
      action: 'Run the free DPDP check',
    },
  },
  'cgst-amendment-bill-2026-clause-by-clause-for-tax-professionals': {
    assessment: GST,
    cluster: 'gst',
    hook: {
      question: 'Reviewing a client before April 2027? Check past returns, open notices, ITC and reverse charge in one guided GST check.',
      action: 'Run the GST Health Check',
    },
  },
  'childrens-data-and-age-verification-under-dpdp': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Any users under 18? Check your parental consent, age checks and ad tracking against the DPDP Act.',
      action: 'Run the free DPDP check',
    },
  },
  'cloud-kitchen-compliance-from-day-one': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Is your cloud kitchen covered on FSSAI, fire NOC, trade licence, GST and staff rules?',
      action: 'Run the free Food Business check',
    },
  },
  'company-vehicle-fleets-insurance-and-driver-liability': {
    assessment: SH,
    cluster: 'auto-dealers',
    hook: {
      question: 'Employ your own drivers? Check that PF, ESI, gratuity and bonus are right for them.',
      action: 'Run the free Statutory Health check',
    },
  },
  'compliance-due-diligence-what-investors-actually-check': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Investors will check labour, GST, POSH and data records. Find your gaps before they do.',
      action: 'Run the free State-wise check',
    },
  },
  'compliance-software-what-to-actually-look-for': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Before you buy software, find out which statutory gaps you actually need it to fix.',
      action: 'Run the free Statutory Health check',
    },
  },
  'compounding-of-offences-settling-without-prosecution': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'Better than compounding a default: find missed PF, ESI, bonus or gratuity duties before an inspector does.',
      action: 'Run the free Statutory Health check',
    },
  },
  'constituting-an-icc-the-six-mistakes-that-void-it': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: "Is your Internal Committee valid? Check the presiding officer, external member and women's share in minutes.",
      action: 'Run the free POSH check',
    },
  },
  'contract-labour-when-the-principal-employer-pays-the-pf': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'Using contract workers? Check whether your contractor licensing and PF position would hold up.',
      action: 'Run the free Labour Code check',
    },
  },
  'converting-contractors-to-employees-the-compliance-playbook': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Moving contractors to payroll? Check PF, ESI, gratuity, bonus and Professional Tax before the first salary.',
      action: 'Run the free Statutory Health check',
    },
  },
  'cookie-consent-and-website-compliance-in-india': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Does your website ask for cookie consent, keep the record and let people withdraw? Check in minutes.',
      action: 'Run the free DPDP check',
    },
  },
  'countdown-to-13-may-2027-the-dpdp-compliance-roadmap': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'How far are you from ready for 13 May 2027? Get your DPDP score and your biggest gaps.',
      action: 'Run the free DPDP check',
    },
  },
  'cross-border-data-transfer-under-dpdp': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Sending data to overseas tools or vendors? Check your consent, sharing and security under the DPDP Act.',
      action: 'Run the free DPDP check',
    },
  },
  'crossing-100-employees-standing-orders-and-works-committees': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'At 100 workers, do you have a works committee and a canteen? Check every threshold that applies to you.',
      action: 'Run the free Labour Code check',
    },
  },
  'crossing-300-employees-retrenchment-approval-and-more': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Near 300 workers? Check your standing orders, works committee and retrenchment practice.',
      action: 'Run the free Labour Code check',
    },
  },
  'crossing-50-employees-creche-canteen-and-what-else': {
    assessment: LC,
    cluster: 'business-compliance',
    hook: {
      question: 'At 50 employees, is your creche in place? Check what else the Labour Codes expect at your size.',
      action: 'Run the free Labour Code check',
    },
  },
  'crossing-rs-1-5-cr-rs-5-cr-rs-40-cr-turnover-what-triggers-what': {
    assessment: GST,
    cluster: 'business-compliance',
    hook: {
      question: 'Crossed a turnover limit this year? Check your GST registration, e-invoicing and annual return duties.',
      action: 'Run the free GST check',
    },
  },
  'csr-applicability-the-three-thresholds': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'CSR applies to few companies. PF, ESI, gratuity and bonus apply to most. Are yours in order?',
      action: 'Run the free Statutory Health check',
    },
  },
  'ctc-vs-in-hand-salary-where-your-money-actually-goes': {
    assessment: SH,
    cluster: 'payroll-pf-esi',
    calculator: 'ctc',
    hook: {
      question: 'Run payroll? Check that PF, ESI, Professional Tax, gratuity and bonus are handled correctly.',
      action: 'Run the free Statutory Health check',
    },
  },
  'cyber-insurance-and-dpdp-penalties-are-regulatory-fines-insurable': {
    assessment: DPDP,
    cluster: 'dpdp',
    calculator: 'penalty',
    hook: {
      question: 'A policy may not pay a DPDP fine. Is your breach plan, access control and consent in order?',
      action: 'Run the free DPDP check',
    },
  },
  'd-o-insurance-for-indian-founders-and-directors': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'D&O cover does not fix missed PF, ESI or gratuity duties. Check yours in a few minutes.',
      action: 'Run the free Statutory Health check',
    },
  },
  'data-breach-notification-under-dpdp-the-72-hour-drill': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Could you detect and report a data breach within 72 hours? Check your response plan now.',
      action: 'Run the free DPDP check',
    },
  },
  'data-retention-and-erasure-schedules-that-actually-hold-up': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Do you have a written retention policy and a way to delete data on request? Check in minutes.',
      action: 'Run the free DPDP check',
    },
  },
  'dealer-customer-data-under-dpdp-leads-finance-and-insurance': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Are your customer consents and DMS, finance and insurance data agreements ready for DPDP?',
      action: 'Run the free Auto Dealer check',
    },
  },
  'dealer-principal-personal-liability-where-it-bites': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Which gaps could land on you as dealer principal? Check labour, tax, insurance and fire duties.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'dealer-trade-certificate-and-cmvr-obligations': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Is your Form 17 trade certificate valid for every class of vehicle you move? Check your CMVR duties.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'dg-sets-electrical-safety-and-building-nocs': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'DG set papers in order? Now check your other state registrations: Shops Act, Professional Tax and Labour Welfare Fund.',
      action: 'Check your state, free summary',
    },
  },
  'digital-wage-payment-the-end-of-cash-salaries': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    hook: {
      question: 'Are wages paid within 7 days, above the minimum and on a 50% basic structure? Check your payroll.',
      action: 'Run the free Labour Code check',
    },
  },
  'director-and-officer-personal-liability-explained': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'As a director, do you know whether PF and ESI are deposited by the 15th every month? Check now.',
      action: 'Run the free Statutory Health check',
    },
  },
  'director-kyc-and-din-compliance': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Director KYC done? Check that PF, ESI, Professional Tax, gratuity and bonus are covered too.',
      action: 'Run the free Statutory Health check',
    },
  },
  'do-you-need-a-data-protection-officer': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Have you named someone responsible for data protection? Check this and your other DPDP duties.',
      action: 'Run the free DPDP check',
    },
  },
  'do-you-need-an-internal-committee-posh-applicability-at-10-employees': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Have 10 or more employees? Check whether your Internal Committee and POSH records are complete.',
      action: 'Run the free POSH check',
    },
  },
  'do-you-still-need-to-comply-with-the-spdi-rules': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Still working to the old SPDI Rules? See how ready you are for the DPDP Act.',
      action: 'Run the free DPDP check',
    },
  },
  'dpdp-act-2023-readiness-checklist': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'How many of these DPDP steps have you really done? Get your readiness score in a few minutes.',
      action: 'Run the free DPDP check',
    },
  },
  'dpdp-gap-assessment-vs-maturity-model': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Want your DPDP gap assessment now? Answer the questions and see your score and top gaps.',
      action: 'Run the free DPDP check',
    },
  },
  'dpdp-compliance-for-saas-companies-selling-to-enterprises': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Will your DPDP answers satisfy an enterprise buyer? Find the gaps before they ask.',
      action: 'Run the free DPDP check',
    },
  },
  'dpdp-for-auto-dealers-customer-data-finance-and-insurance-leads': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Does your dealership take clear consent before sharing leads with lenders and insurers?',
      action: 'Run the free Auto Dealer check',
    },
  },
  'dpdp-for-clinics-hospitals-and-health-apps': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Is patient data encrypted, access-controlled and covered by a breach plan? Check your DPDP gaps.',
      action: 'Run the free DPDP check',
    },
  },
  'dpdp-for-d2c-and-e-commerce': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Does your store record marketing and cookie consent, and honour opt-outs? Check your DPDP gaps.',
      action: 'Run the free DPDP check',
    },
  },
  'dpdp-readiness-in-30-days-the-sme-sprint-plan': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Start your 30 days with a baseline: get your DPDP score and your most urgent gaps.',
      action: 'Run the free DPDP check',
    },
  },
  'dpdp-vs-gdpr-a-side-by-side-for-companies-that-do-both': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'GDPR-ready does not mean DPDP-ready. Check what is still missing for India.',
      action: 'Run the free DPDP check',
    },
  },
  'dpdp-vs-the-old-spdi-rules-what-actually-changed': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Has your privacy setup moved past the SPDI Rules? Check it against the DPDP Act.',
      action: 'Run the free DPDP check',
    },
  },
  'e-invoicing-applicability-and-the-30-day-irp-rule': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-registration',
    hook: {
      question: 'Crossed the e-invoice threshold? Check IRN generation, e-way bills and the rest of your GST process in one guided check.',
      action: 'Run the GST Health Check',
    },
  },
  'edli-vs-term-life-what-your-pf-already-covers': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf',
    hook: {
      question: 'EDLI only helps if every eligible employee is in EPF. Check your PF and social security cover.',
      action: 'Run the free Labour Code check',
    },
  },
  'emergency-drills-and-evacuation-records-inspectors-ask-for': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Drill records ready? Check your factory licence, registers and other inspection items for your state.',
      action: 'Run the free State-wise check',
    },
  },
  'e-commerce-rules-2027-what-online-sellers-must-change': {
    assessment: DPDP,
    cluster: 'business-compliance',
    hook: {
      question: 'Changing your checkout for the new rules? Check how your store handles customer data and consent too.',
      action: 'Run the free DPDP check',
    },
  },
  'employee-records-what-to-keep-and-for-how-long': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Are your PF, ESI, gratuity and bonus in order before an inspector asks? Check them, plus Professional Tax, in 12 yes/no questions.',
      action: 'Check your records, free',
    },
  },
  'employee-vs-consultant-vs-contractor-how-india-draws-the-line': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'If your consultants were treated as employees, would PF, ESI, gratuity and bonus be in place?',
      action: 'Run the free Statutory Health check',
    },
  },
  'employee-vs-contractor-misclassification-the-real-exposure': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Unsure about your contractors? Start by checking PF, ESI, gratuity and bonus for the staff you have.',
      action: 'Run the free Statutory Health check',
    },
  },
  'employee-transport-compliance-checklist-under-the-labour-codes': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Running night shifts? Check your consent, working hours, overtime and the rest of the Labour Code rules in one go.',
      action: 'Run the free Labour Code check',
    },
  },
  'employees-compensation-policy-when-its-legally-required': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Which of your workers does ESI cover, and which are your own liability? Check ESI, PF and gratuity in one go.',
      action: 'Check your ESI and PF duties, free',
    },
  },
  'epf-scheme-2026-what-actually-changed-for-employers': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'Is every employee earning up to Rs 25,000 a month enrolled in EPF? Check your position.',
      action: 'Run the free Labour Code check',
    },
  },
  'epf-vs-esic-what-each-one-actually-covers': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'Are all eligible staff in EPF (up to Rs 25,000) and ESIC (up to Rs 21,000)? Check in minutes.',
      action: 'Run the free Labour Code check',
    },
  },
  'equal-pay-and-gender-wage-gap-obligations-under-the-code-on-wages': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Do you pay the same for the same or similar work? Check this and your other Labour Code duties.',
      action: 'Run the free Labour Code check',
    },
  },
  'esic-2026-coverage-now-extends-to-it-bpo-and-commercial-offices': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'IT, BPO or office employer? Check whether everyone earning up to Rs 21,000 is registered with ESIC.',
      action: 'Run the free Labour Code check',
    },
  },
  'esic-inspections-damages-and-interest': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'penalty',
    hook: {
      question: 'Would your ESI and PF records survive an inspection? Check registration, enrolment and deposits.',
      action: 'Run the free Labour Code check',
    },
  },
  'esop-compliance-grants-filings-and-tax': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'ESOPs in place? Check the basics for the same team: PF, ESI, Professional Tax, gratuity and bonus.',
      action: 'Run the free Statutory Health check',
    },
  },
  'ev-dealerships-charging-infrastructure-and-battery-compliance': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Are your EV charger approvals and end-of-life battery process in order? Check your dealership.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'every-labour-law-penalty-in-one-table': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'Which of these penalties could apply to you? Check PF, ESI, Professional Tax, gratuity and bonus.',
      action: 'Run the free Statutory Health check',
    },
  },
  'extended-warranties-and-service-contracts-are-you-selling-insurance': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Selling warranties or insurance at the counter? Check your MISP duties before a complaint does.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'factory-licence-under-the-osh-code-thresholds-and-process': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Crossed 20 workers? That is also when PF applies. Check PF, ESI, Professional Tax, gratuity and bonus in 12 yes/no questions.',
      action: 'Check your statutory basics, free',
    },
  },
  'fema-and-fdi-reporting-for-funded-startups': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'FEMA filings done? Check that PF, ESI, Professional Tax, gratuity and bonus are in order too.',
      action: 'Run the free Statutory Health check',
    },
  },
  'fidelity-and-crime-insurance-employee-fraud-cover': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Cover protects against fraud, not missed PF or ESI deposits. Check your statutory position.',
      action: 'Run the free Statutory Health check',
    },
  },
  'final-central-rules-vs-the-december-draft-what-changed': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Whatever the final rules say, are your wages, hours and registers ready for the Labour Codes?',
      action: 'Run the free Labour Code check',
    },
  },
  'fire-and-burglary-cover-reading-your-policys-compliance-warranties': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Insurers look at licences after a loss. Check the registrations your state expects you to hold.',
      action: 'Run the free State-wise check',
    },
  },
  'fire-and-safety-compliance-for-coworking-spaces-and-malls': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Fire duties clear? Check Shops Act registration, Professional Tax and labour rules for your state.',
      action: 'Run the free State-wise check',
    },
  },
  'fire-noc-in-india-who-needs-one-and-how-to-get-it': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'A fire NOC is one licence of several. Check which registrations your business needs in your state.',
      action: 'Run the free State-wise check',
    },
  },
  'fire-noc-renewal-and-the-occupancy-certificate-trap': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Fire NOC renewed? Check your other state registrations before they lapse too.',
      action: 'Run the free State-wise check',
    },
  },
  'fire-safety-audit-checklist-for-offices-shops-and-restaurants': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Fire audit done? Now check your Shops Act, labour and state registrations in the same sitting.',
      action: 'Run the free State-wise check',
    },
  },
  'fixed-term-employment-gratuity-after-one-year': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'gratuity',
    hook: {
      question: 'Do you pay pro-rata gratuity to fixed-term staff after one year? Check your Labour Code position.',
      action: 'Run the free Labour Code check',
    },
  },
  'food-labelling-and-display-regulations': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Do your labels and FSSAI display meet the rules? Check your food business in minutes.',
      action: 'Run the free Food Business check',
    },
  },
  'fostac-training-who-needs-a-certified-food-safety-supervisor': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Have your food handlers done FoSTaC training? Check this and your other FSSAI duties.',
      action: 'Run the free Food Business check',
    },
  },
  'free-vs-paid-compliance-assessments-what-you-actually-get': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'See for yourself: answer up to 12 questions and get your score and top gaps before paying anything.',
      action: 'Run the free Statutory Health check',
    },
  },
  'fssai-license-2026-food-business-guide': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Do you hold the right FSSAI licence for your turnover? Check it with your other food business duties.',
      action: 'Run the free Food Business check',
    },
  },
  'fssai-penalties-improvement-notices-and-product-recalls': {
    assessment: FOOD,
    cluster: 'food-business',
    calculator: 'penalty',
    hook: {
      question: 'Would an FSSAI officer find a gap in your kitchen today? Check before the notice comes.',
      action: 'Run the free Food Business check',
    },
  },
  'fssai-registration-vs-state-licence-vs-central-licence': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Registration, State or Central licence: is yours the right one? Check your whole licence position.',
      action: 'Run the free Food Business check',
    },
  },
  'full-and-final-settlement-the-two-day-rule-nobody-follows': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'gratuity',
    hook: {
      question: 'Do you settle final dues within 2 working days? Check this and your other Labour Code duties.',
      action: 'Run the free Labour Code check',
    },
  },
  'gig-and-platform-workers-what-aggregators-now-owe': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Engage gig or platform workers? Check your Social Security Fund duty and the rest of the Labour Codes.',
      action: 'Run the free Labour Code check',
    },
  },
  'gratuity-calculation-explained-with-the-labour-code-formula': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'gratuity',
    hook: {
      question: 'Is your gratuity liability insured and paid on the right wage base? Check your Labour Code position.',
      action: 'Run the free Labour Code check',
    },
  },
  'gratuity-vs-superannuation-vs-nps-how-they-actually-differ': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'gratuity',
    hook: {
      question: 'Gratuity is the one you must pay. Check that yours is insured and calculated correctly.',
      action: 'Run the free Labour Code check',
    },
  },
  'group-health-insurance-for-employees-mandate-or-myth': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Group cover is optional for many. ESI may not be. Check whether your ESI and PF are in order.',
      action: 'Run the free Statutory Health check',
    },
  },
  'gst-amendment-bills-2026-what-changes-for-small-businesses': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-late-fee',
    hook: {
      question: 'Any old GSTR-1 or GSTR-3B still unfiled? Check your returns, ITC and notices before the filing window gets shorter.',
      action: 'Check your GST filing',
    },
  },
  'gst-and-tcs-on-vehicle-sales': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Are GST rates, TCS above Rs 10 lakh and your returns right on every vehicle invoice? Check now.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'gst-composition-scheme-who-qualifies-and-when-it-hurts': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-registration',
    hook: {
      question: 'On composition, or thinking of it? Check your scheme choice alongside invoicing, ITC and return filing in one guided GST check.',
      action: 'Run the GST Health Check',
    },
  },
  'gst-late-fees-and-interest-gstr-3b-gstr-1-gstr-9': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-late-fee',
    hook: {
      question: 'Paying late fees or interest more than once a year? Find the filing gaps behind them before they turn into a notice.',
      action: 'Check your GST filing',
    },
  },
  'gst-notices-asmt-10-drc-01-and-how-to-respond': {
    assessment: GST,
    cluster: 'gst',
    hook: {
      question: 'Most GST notices start with a mismatch you could have caught. Check your returns, ITC and records for the usual triggers.',
      action: 'Find your notice risks',
    },
  },
  'gst-registration-thresholds-for-small-businesses': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-registration',
    hook: {
      question: 'Do you need GST registration yet? Check your turnover and the compulsory triggers in minutes.',
      action: 'Run the free GST check',
    },
  },
  'gstr-9-and-9c-annual-return-who-must-file': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-late-fee',
    hook: {
      question: 'Does your GSTR-9 match your books, your GSTR-1 and your 3B? Check the whole year before the annual return locks it in.',
      action: 'Run the GST Health Check',
    },
  },
  'handling-a-complaint-found-to-be-false': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Is your committee trained to tell an unproven complaint from a false one? Check your POSH setup.',
      action: 'Run the free POSH check',
    },
  },
  'handling-a-data-principal-rights-request-the-dsar-workflow': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'If someone asked you to delete their data today, could you? Check your DPDP rights process.',
      action: 'Run the free DPDP check',
    },
  },
  'hazardous-waste-rules-for-workshops-and-small-units': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Generating waste oil or effluent? Check your Consent to Operate and factory licence for your state.',
      action: 'Run the free State-wise check',
    },
  },
  'hiring-remote-employees-in-other-states-pt-lwf-and-s-e': {
    assessment: SW,
    cluster: 'state-compliance',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'Hired someone in another state? Check Professional Tax and Shops Act duties for each state.',
      action: 'Run the free State-wise check',
    },
  },
  'hiring-your-first-employee-in-india-the-legal-checklist': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Hiring now? Check which of PF, ESI, Professional Tax, gratuity and bonus already apply to you.',
      action: 'Run the free Statutory Health check',
    },
  },
  'home-based-food-businesses-the-minimum-legal-setup': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Selling food from home? Check your FSSAI registration, labelling and GST in a few minutes.',
      action: 'Run the free Food Business check',
    },
  },
  'how-the-labour-codes-change-your-employees-take-home-pay': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'ctc',
    hook: {
      question: 'Is basic pay at least 50% of CTC in your company? Check your structure before you revise salaries.',
      action: 'Run the free Labour Code check',
    },
  },
  'hygiene-rating-and-third-party-fssai-audits': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Ready for a hygiene rating? Check your records, training, water and pest control first.',
      action: 'Run the free Food Business check',
    },
  },
  'icc-vs-local-committee-which-one-handles-your-posh-complaint': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'If your workplace needs an Internal Committee, is it set up correctly? Check in minutes.',
      action: 'Run the free POSH check',
    },
  },
  'igst-amendment-bill-2026-export-of-services': {
    assessment: GST,
    cluster: 'gst',
    hook: {
      question: 'Buying or selling services across borders? Check reverse charge, e-invoicing, ITC and return filing in one guided GST check.',
      action: 'Run the GST Health Check',
    },
  },
  'importing-or-exporting-food-licences-and-clearances': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Trading in food? Check that your FSSAI licence, labelling and GST are right at home first.',
      action: 'Run the free Food Business check',
    },
  },
  'in-force-vs-not-yet-what-actually-applies-to-you-today': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Not sure what applies to you today? Check your business against the Labour Codes in minutes.',
      action: 'Run the free Labour Code check',
    },
  },
  'in-house-vs-outsourced-payroll-what-actually-changes': {
    assessment: SH,
    cluster: 'payroll-pf-esi',
    hook: {
      question: 'Whoever runs payroll, you carry the liability. Check PF, ESI, Professional Tax and bonus now.',
      action: 'Run the free Statutory Health check',
    },
  },
  'insurance-wont-save-you-from-these-five-compliance-failures': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'No policy pays for missed PF or ESI. Check whether you have any of these gaps today.',
      action: 'Run the free Statutory Health check',
    },
  },
  'interns-apprentices-and-consultants-do-you-owe-pf-and-esi': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'Is everyone who should be in PF and ESI enrolled? Check your position.',
      action: 'Run the free Labour Code check',
    },
  },
  'itc-reconciliation-gstr-2b-ims-and-rule-88d': {
    assessment: GST,
    cluster: 'gst',
    hook: {
      question: 'Claiming ITC that is not in your GSTR-2B? Check your reconciliation, IMS actions and reversals before the department does.',
      action: 'Check your ITC process',
    },
  },
  'jan-vishwas-act-2026-what-is-in-force-for-your-business': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'The Jan Vishwas Act does not relax PF, ESI or gratuity. Check where your business stands on those.',
      action: 'Check your statutory health',
    },
  },
  'labour-codes-2025-employer-checklist': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Prefer a score to a PDF? Answer the questions and see which Labour Code gaps need fixing first.',
      action: 'Run the free Labour Code check',
    },
  },
  'labour-codes-9-things-hr-must-fix-in-the-next-90-days': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Which of these 9 have you already fixed? Get your Labour Code score and your top gaps.',
      action: 'Run the free Labour Code check',
    },
  },
  'labour-codes-state-tracker-which-states-have-notified-rules': {
    assessment: SW,
    cluster: 'state-compliance',
    hook: {
      question: "Know your state's position? Check which central and state rules apply to your business now.",
      action: 'Run the free State-wise check',
    },
  },
  'labour-compliance-for-restaurants-the-part-everyone-forgets': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'FSSAI done? Check wages, PF, ESI, wage slips and POSH for your restaurant staff too.',
      action: 'Run the free Food Business check',
    },
  },
  'labour-welfare-fund-rates-due-dates-and-which-states-have-one': {
    assessment: SW,
    cluster: 'state-compliance',
    hook: {
      question: 'Got LWF covered? Check Professional Tax, Shops Act and labour rules for your state too.',
      action: 'Run the free State-wise check',
    },
  },
  'leave-rules-under-the-labour-codes-el-cl-sl-and-encashment': {
    assessment: LC,
    cluster: 'labour-codes',
    calculator: 'penalty',
    hook: {
      question: 'Leave is only one of the things the Labour Codes changed. Is your HR policy ready for the rest: wages, overtime, working hours, gratuity?',
      action: 'See what applies to you, free',
    },
  },
  'legal-metrology-penalties-2026-for-packaged-goods-sellers': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Labels are one part of running a shop or brand. Check your staff side too: PF, ESI, Professional Tax and gratuity.',
      action: 'Check your statutory health',
    },
  },
  'liquor-licence-a-state-by-state-reality-check': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Serving alcohol? Check your excise licence, permitted hours, age checks and stock register.',
      action: 'Run the free Food Business check',
    },
  },
  'maternity-benefit-act-26-weeks-creche-rules-and-what-employers-miss': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Does your leave policy give 26 weeks, with a creche at 50+ staff? Check your position.',
      action: 'Run the free Labour Code check',
    },
  },
  'minimum-wages-under-the-code-on-wages-a-state-wise-overview': {
    assessment: LC,
    cluster: 'state-compliance',
    hook: {
      question: 'Do you pay at least the notified minimum wage for each area and skill level? Check now.',
      action: 'Run the free Labour Code check',
    },
  },
  'misp-rules-what-dealers-can-and-cannot-do-when-selling-insurance': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: "Is your dealership's MISP appointment, designated person and insurer choice in line with IRDAI rules?",
      action: 'Run the free Auto Dealer check',
    },
  },
  'used-vehicle-dealer-rules-2027-six-month-transfer-form-29c': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Do you take in used vehicles? Check your authorisation certificate, Form 29C and six-month transfers with your other dealer duties.',
      action: 'Check your dealership',
    },
  },
  'motor-vehicles-act-changes-2026-for-dealers-and-fleets': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Run a dealership? Check your Trade Certificate, insurance selling, labour and data protection duties in one place.',
      action: 'Check your dealership',
    },
  },
  'multi-state-employers-surviving-28-different-rule-timelines': {
    assessment: SW,
    cluster: 'state-compliance',
    hook: {
      question: 'Staff in several states? Check which state rules you already meet and which you are missing.',
      action: 'Run the free State-wise check',
    },
  },
  'notice-pay-garden-leave-and-enforceable-notice-periods': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'When someone leaves, do you settle dues within 2 working days? Check your exit process.',
      action: 'Run the free Labour Code check',
    },
  },
  'old-labour-acts-vs-new-labour-codes-clause-by-clause': {
    assessment: LC,
    cluster: 'labour-codes',
    calculator: 'penalty',
    hook: {
      question: 'Still running HR on the old Acts? Check your policies against the four Labour Codes.',
      action: 'Run the free Labour Code check',
    },
  },
  'onboarding-a-new-employee-the-12-statutory-steps': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Do your new joiners get PF, ESI and Professional Tax from month one? Check your setup.',
      action: 'Run the free Statutory Health check',
    },
  },
  'opening-an-office-in-a-second-state-the-compliance-checklist': {
    assessment: SW,
    cluster: 'state-compliance',
    hook: {
      question: 'Opening in a second state? Check the registrations that state expects from day one.',
      action: 'Run the free State-wise check',
    },
  },
  'opening-your-first-factory-the-compliance-checklist': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Is your factory licence, Consent to Operate and labour registration in place? Check before you start.',
      action: 'Run the free State-wise check',
    },
  },
  'overtime-pay-rules-in-india-double-wages-caps-and-records': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    hook: {
      question: 'Do you pay overtime at double rate, with consent on record? Check your overtime practice.',
      action: 'Run the free Labour Code check',
    },
  },
  'payment-of-bonus-act-who-qualifies-and-how-much': {
    assessment: SH,
    cluster: 'payroll-pf-esi',
    hook: {
      question: 'Is your 8.33% bonus paid on time with registers to prove it? Check your bonus compliance.',
      action: 'Run the free Statutory Health check',
    },
  },
  'perpetual-fssai-licences-do-you-still-have-to-renew': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'No renewal does not mean no checks. See if your FSSAI licence, display and records are in order.',
      action: 'Run the free Food Business check',
    },
  },
  'pf-calculator-how-much-epf-will-you-retire-with': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf',
    hook: {
      question: 'Run a team? Check that everyone earning up to Rs 25,000 is enrolled and deposits go in by the 15th.',
      action: 'Run the free Labour Code check',
    },
  },
  'pf-esi-applicability-employer-guide': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'Do PF and ESI apply to you, and is everyone enrolled? Check your position in minutes.',
      action: 'Run the free Labour Code check',
    },
  },
  'pf-withdrawal-and-transfer-what-hr-is-actually-responsible-for': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf',
    hook: {
      question: 'Clean exits start with clean deposits. Check your PF enrolment, deposits and final settlement.',
      action: 'Run the free Labour Code check',
    },
  },
  'pollution-board-consent-cte-cto-and-who-needs-them': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Do you hold a valid Consent to Operate? Check this with your factory and labour registrations.',
      action: 'Run the free State-wise check',
    },
  },
  'posh-act-icc-requirements': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Does your Internal Committee meet every one of these requirements? Check in a few minutes.',
      action: 'Run the free POSH check',
    },
  },
  'posh-annual-report-deadline-format-and-board-report-disclosure': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: "Is this year's POSH annual report filed and disclosed? Check it with your other POSH duties.",
      action: 'Run the free POSH check',
    },
  },
  'posh-faq-internal-committee-questions-answered': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Know the answers? Now check if your own committee, policy and training records are complete.',
      action: 'Run the free POSH check',
    },
  },
  'posh-for-remote-and-hybrid-teams-where-does-workplace-end': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Does your POSH setup reach remote staff and every office? Check your committee and training.',
      action: 'Run the free POSH check',
    },
  },
  'posh-in-schools-hospitals-and-ngos': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Does your school, hospital or NGO have a valid Internal Committee? Check in a few minutes.',
      action: 'Run the free POSH check',
    },
  },
  'posh-penalties-fines-licence-cancellation-and-contempt-risk': {
    assessment: POSH,
    cluster: 'posh',
    calculator: 'penalty',
    hook: {
      question: 'Could your business face a POSH penalty? Check your committee, policy, training and report.',
      action: 'Run the free POSH check',
    },
  },
  'posh-training-how-often-for-whom-and-what-records-to-keep': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Can you show attendance records for your last POSH training? Check your whole POSH setup.',
      action: 'Run the free POSH check',
    },
  },
  'pre-owned-vehicle-sales-disclosure-and-title-obligations': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: "Selling used vehicles too? Check your dealership's paperwork, tax and customer data duties.",
      action: 'Run the free Auto Dealer check',
    },
  },
  'preparing-for-acquisition-compliance-skeletons-to-clear-first': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Find the skeletons before the buyer does. Check labour, GST, POSH and data duties in one go.',
      action: 'Run the free State-wise check',
    },
  },
  'product-liability-and-recall-cover-for-food-and-manufacturing': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Food business? Check labelling, supplier licences and safety records before you need the cover.',
      action: 'Run the free Food Business check',
    },
  },
  'professional-tax-state-wise-guide': {
    assessment: SW,
    cluster: 'state-compliance',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'Registered for Professional Tax in every state where you have staff? Check in a few minutes.',
      action: 'Run the free State-wise check',
    },
  },
  'public-liability-insurance-act-mandatory-cover-for-hazardous-units': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Handling hazardous substances? Check your factory licence and pollution consent too.',
      action: 'Run the free State-wise check',
    },
  },
  'raising-your-first-round-the-compliance-diligence-pack': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: "Raising soon? Check labour, GST, POSH and data gaps before your investor's lawyer does.",
      action: 'Run the free State-wise check',
    },
  },
  'reporting-a-workplace-accident-forms-deadlines-compensation': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'If someone were hurt today, would ESI cover them? Check your ESI and PF registration.',
      action: 'Run the free Statutory Health check',
    },
  },
  'responding-to-a-show-cause-notice': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'A notice often points to one gap. Check for others in PF, ESI, Professional Tax and bonus.',
      action: 'Run the free Statutory Health check',
    },
  },
  'retrenchment-and-layoffs-the-100-vs-300-employee-threshold': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Restructuring, or growing towards 300 workers? See which Labour Code duties apply at your size: retrenchment, standing orders, wages, working hours.',
      action: 'Check your Labour Code duties, free',
    },
  },
  'retrospective-liability-why-well-fix-it-later-costs-more': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'penalty',
    hook: {
      question: 'How much have you left for later? Check your wage structure, PF and ESI before dues build up.',
      action: 'Run the free Labour Code check',
    },
  },
  'risk-based-fssai-inspections-how-to-be-ready': {
    assessment: FOOD,
    cluster: 'food-business',
    calculator: 'penalty',
    hook: {
      question: 'If an FSSAI inspector came tomorrow, would your records be ready? Check your food business now.',
      action: 'Run the free Food Business check',
    },
  },
  'roc-annual-filing-calendar-for-private-limited-companies': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'ROC filings on track? Check the monthly ones too: PF, ESI and Professional Tax.',
      action: 'Run the free Statutory Health check',
    },
  },
  'rs-250-crore-how-dpdp-penalties-are-actually-calculated': {
    assessment: DPDP,
    cluster: 'dpdp',
    calculator: 'penalty',
    hook: {
      question: 'How exposed are you? Check your security safeguards, breach plan and consent under DPDP.',
      action: 'Run the free DPDP check',
    },
  },
  'safety-officers-and-safety-committees-the-headcount-triggers': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Know your headcount duties? Check canteen, creche, works committee and more for your size.',
      action: 'Run the free Labour Code check',
    },
  },
  'salary-structure-design-that-survives-a-labour-inspection': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'ctc',
    hook: {
      question: 'Is basic at least 50% of CTC and every wage above the minimum? Check your salary structure.',
      action: 'Run the free Labour Code check',
    },
  },
  'selling-on-swiggy-and-zomato-the-compliance-documents-they-ask-for': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Listing on Swiggy or Zomato? Check your FSSAI licence, GST and trade licence before you apply.',
      action: 'Run the free Food Business check',
    },
  },
  'she-box-registration-the-step-most-employers-have-skipped': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Is your Internal Committee registered, and complete? Check your POSH setup in minutes.',
      action: 'Run the free POSH check',
    },
  },
  'shops-and-establishments-vs-factory-licence-which-applies-to-you': {
    assessment: SW,
    cluster: 'state-compliance',
    hook: {
      question: 'Shops Act, factory licence or both? Check the registrations your business needs in your state.',
      action: 'Run the free State-wise check',
    },
  },
  'showroom-fire-noc-and-building-compliance': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: "Is your showroom's fire NOC current and your alarm system serviced? Check your dealership.",
      action: 'Run the free Auto Dealer check',
    },
  },
  'shram-suvidha-and-the-unified-annual-return': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Have you taken single registration on Shram Suvidha? Check this and your other Labour Code duties.',
      action: 'Run the free Labour Code check',
    },
  },
  'single-registration-single-licence-single-return-the-promise-vs-reality': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Simpler filing does not remove the duties. Check your Labour Code position in a few minutes.',
      action: 'Run the free Labour Code check',
    },
  },
  'standing-orders-under-the-ir-code-who-needs-them': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Do you need standing orders at your size? Check this with your other Industrial Relations duties.',
      action: 'Run the free Labour Code check',
    },
  },
  'statutory-audit-vs-tax-audit-which-thresholds-apply': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Auditors look at PF, ESI, gratuity and bonus too. Check yours before the audit starts.',
      action: 'Run the free Statutory Health check',
    },
  },
  'statutory-registers-every-indian-employer-must-maintain': {
    assessment: SW,
    cluster: 'labour-codes',
    hook: {
      question: 'Are your wage and attendance registers up to date? Check them with your other state duties.',
      action: 'Run the free State-wise check',
    },
  },
  'street-vendors-are-now-deemed-registered-what-that-means': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Growing beyond a stall? Check which FSSAI, GST and trade licence rules apply to you.',
      action: 'Run the free Food Business check',
    },
  },
  'surviving-an-epfo-7a-inquiry': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'penalty',
    hook: {
      question: 'Would your PF enrolment and deposits hold up in a 7A inquiry? Check your position first.',
      action: 'Run the free Labour Code check',
    },
  },
  'tds-on-salary-form-16-24q-and-the-employers-deadlines': {
    assessment: SH,
    cluster: 'payroll-pf-esi',
    calculator: 'ctc',
    hook: {
      question: 'TDS filed? Check the other salary deductions too: PF, ESI and Professional Tax.',
      action: 'Run the free Statutory Health check',
    },
  },
  'tds-tcs-rate-chart-and-due-dates': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'TDS deposited? Check that PF and ESI go in by the 15th and Professional Tax is covered.',
      action: 'Run the free Statutory Health check',
    },
  },
  'technicians-contract-labour-and-pf-at-dealerships': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Are your technicians and helpers covered by PF and ESI, contract staff included? Check now.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'the-13-november-2026-consent-manager-deadline-what-every-business-must-do': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Consent Manager rules may not touch you. May 2027 will. Check how ready your business is.',
      action: 'Run the free DPDP check',
    },
  },
  'the-2027-master-compliance-calendar-all-laws-one-page': {
    assessment: SW,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: "Which of these deadlines apply to you? Check your state's Professional Tax, LWF and Shops Act obligations in one go.",
      action: 'Check your state compliance',
    },
  },
  'the-50-wages-rule-how-the-code-on-wages-rewrites-your-salary-structure': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'ctc',
    hook: {
      question: 'Is basic pay plus DA at least 50% of every salary you pay? Check your structure now.',
      action: 'Run the free Labour Code check',
    },
  },
  'the-auto-dealership-compliance-checklist-labour-cmvr-misp-dpdp-fire': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Turn this checklist into a score: check labour, CMVR, MISP, DPDP and fire for your dealership.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'the-complete-compliance-checklist-for-agritech-and-food-processing': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Processing or packing food? Check your FSSAI licence, labelling, staff and safety records.',
      action: 'Run the free Food Business check',
    },
  },
  'the-complete-compliance-checklist-for-auto-dealerships-in-india': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'How does your dealership score on MISP, trade certificate, labour and data rules? Check now.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'the-complete-compliance-checklist-for-bpos-and-global-capability-centres': {
    assessment: LC,
    cluster: 'business-compliance',
    hook: {
      question: 'Women on night shifts? Check safety, transport and consent with your other Labour Code duties.',
      action: 'Run the free Labour Code check',
    },
  },
  'the-complete-compliance-checklist-for-construction-companies-in-india': {
    assessment: LC,
    cluster: 'business-compliance',
    hook: {
      question: "Are your contractors licensed and migrant workers covered? Check your sites' Labour Code position.",
      action: 'Run the free Labour Code check',
    },
  },
  'the-complete-compliance-checklist-for-coworking-operators-in-india': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Is each centre covered on Shops Act, GST and staff rules for its state? Check in minutes.',
      action: 'Run the free State-wise check',
    },
  },
  'the-complete-compliance-checklist-for-d2c-and-e-commerce-brands': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Does your brand collect customer data the right way? Check your consent, sharing and security.',
      action: 'Run the free DPDP check',
    },
  },
  'the-complete-compliance-checklist-for-gig-and-delivery-platforms': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Do you contribute to the Social Security Fund for your gig workers? Check your position.',
      action: 'Run the free Labour Code check',
    },
  },
  'the-complete-compliance-checklist-for-hospitals-and-clinics-in-india': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'Run a hospital or clinic? Check your staff side first: PF, ESI, Professional Tax, gratuity and bonus.',
      action: '12 yes/no questions, free summary',
    },
  },
  'the-complete-compliance-checklist-for-hotels-and-hospitality-in-india': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Is your hotel kitchen, bar and staff covered on FSSAI, fire, excise and labour rules?',
      action: 'Run the free Food Business check',
    },
  },
  'the-complete-compliance-checklist-for-it-and-saas-startups-in-india': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: "Will your data practices pass an enterprise buyer's review? Check your DPDP gaps now.",
      action: 'Run the free DPDP check',
    },
  },
  'the-complete-compliance-checklist-for-logistics-and-warehousing-in-india': {
    assessment: LC,
    cluster: 'business-compliance',
    hook: {
      question: 'Are contract workers, overtime and working hours in line with the Labour Codes? Check now.',
      action: 'Run the free Labour Code check',
    },
  },
  'the-complete-compliance-checklist-for-manufacturing-smes-in-india': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Is your factory licence, Consent to Operate, PF and ESI in order? Check your unit in minutes.',
      action: 'Run the free State-wise check',
    },
  },
  'the-complete-compliance-checklist-for-ngos-and-trusts-in-india': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Paid staff at your NGO? Check PF, ESI, Professional Tax, gratuity and bonus for them.',
      action: 'Run the free Statutory Health check',
    },
  },
  'the-complete-compliance-checklist-for-pharma-and-medical-devices': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: "Check your plant's factory licence, pollution consent and labour registrations in one go.",
      action: 'Run the free State-wise check',
    },
  },
  'the-complete-compliance-checklist-for-real-estate-and-rera-in-india': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'RERA covered? Check GST, POSH, labour and state registrations for your firm too.',
      action: 'Run the free State-wise check',
    },
  },
  'the-complete-compliance-checklist-for-restaurants-and-qsrs-in-india': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Turn this checklist into a score: check FSSAI, fire, labour and GST for your restaurant.',
      action: 'Run the free Food Business check',
    },
  },
  'the-complete-compliance-checklist-for-retail-chains-in-india': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Is every store covered on Shops Act, Professional Tax, PF and ESI? Check in a few minutes.',
      action: 'Run the free State-wise check',
    },
  },
  'the-complete-compliance-checklist-for-salons-gyms-and-wellness-businesses': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Check your salon, gym or spa on Shops Act, GST, Professional Tax and staff rules.',
      action: 'Run the free State-wise check',
    },
  },
  'the-complete-compliance-checklist-for-schools-and-edtech-in-india': {
    assessment: DPDP,
    cluster: 'business-compliance',
    hook: {
      question: "Holding children's data? Check parental consent, security and retention under the DPDP Act.",
      action: 'Run the free DPDP check',
    },
  },
  'the-complete-compliance-checklist-for-staffing-and-manpower-agencies': {
    assessment: LC,
    cluster: 'labour-codes',
    calculator: 'penalty',
    hook: {
      question: 'Is your contractor licence, PF, ESI and minimum wage position ready for a client audit? Check now.',
      action: 'Run the free Labour Code check',
    },
  },
  'the-complete-restaurant-licence-stack-fssai-fire-trade-liquor-music': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: "Which of these licences are you missing? Check your restaurant's full licence stack in minutes.",
      action: 'Run the free Food Business check',
    },
  },
  'the-employers-payroll-compliance-calendar-month-by-month': {
    assessment: SH,
    cluster: 'payroll-pf-esi',
    hook: {
      question: 'Never miss the 15th? Check your PF, ESI, Professional Tax, gratuity and bonus position.',
      action: 'Run the free Statutory Health check',
    },
  },
  'the-external-member-who-qualifies-what-to-pay': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Appointing an external member? Check the rest of your Internal Committee too: presiding officer, members, written orders and fees.',
      action: 'Check your IC, free summary',
    },
  },
  'the-inspector-cum-facilitator-regime-what-inspections-look-like-now': {
    assessment: LC,
    cluster: 'labour-codes',
    calculator: 'penalty',
    hook: {
      question: 'What would an Inspector-cum-Facilitator find at your workplace? Check before they visit.',
      action: 'Run the free Labour Code check',
    },
  },
  'the-msme-45-day-payment-rule-section-43b-h-and-what-it-does-to-your-vendors': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Do you pay MSME suppliers within 45 days and check their Udyam status? Check your position.',
      action: 'Run the free State-wise check',
    },
  },
  'the-new-definition-of-wages-the-one-change-that-moves-everything': {
    assessment: LC,
    cluster: 'labour-codes',
    calculator: 'ctc',
    hook: {
      question: 'Do your allowances stay within 50% of pay? Check your wage structure under the Labour Codes.',
      action: 'Run the free Labour Code check',
    },
  },
  'the-new-rs-1-5-cr-rs-50-cr-thresholds-which-fssai-licence-do-you-need-now': {
    assessment: FOOD,
    cluster: 'food-business',
    hook: {
      question: 'Is your FSSAI licence right for your turnover? Check it with your other food business duties.',
      action: 'Run the free Food Business check',
    },
  },
  'the-osh-code-what-changed-for-factories-and-sites': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Check your site against the OSH Code: hours, canteen, creche, contractors and night shifts.',
      action: 'Run the free Labour Code check',
    },
  },
  'the-posh-inquiry-step-by-step-the-90-day-timeline': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Could your Internal Committee finish an inquiry in 90 days? Check its constitution, training and how you track the timeline.',
      action: 'Check your IC for free',
    },
  },
  'the-real-cost-of-non-compliance-in-india': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'Which of these costs are you exposed to? Check PF, ESI, Professional Tax, gratuity and bonus.',
      action: 'Run the free Statutory Health check',
    },
  },
  'the-supreme-courts-district-wise-posh-survey-what-it-means-for-you': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'If your district were surveyed today, would your POSH records be ready? Check in minutes.',
      action: 'Run the free POSH check',
    },
  },
  'uan-kyc-and-pf-portability-the-employers-half-of-the-job': {
    assessment: LC,
    cluster: 'payroll-pf-esi',
    calculator: 'pf-esi-pt',
    hook: {
      question: 'UANs done? Check that every eligible employee is enrolled and PF is deposited by the 15th.',
      action: 'Run the free Labour Code check',
    },
  },
  'udyam-registration-what-it-actually-gets-you': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Udyam registered? Check GST, labour and state duties that still apply to a small business.',
      action: 'Run the free State-wise check',
    },
  },
  'under-10-employees-you-still-have-posh-obligations-the-lcc-route': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Under 10 employees? Check what POSH still asks of you, from the Local Committee details you must display to when your own IC becomes mandatory.',
      action: 'Check your POSH duties, free',
    },
  },
  'vehicle-scrappage-and-rvsf-registration': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Do your end-of-life vehicles go to a registered scrapping facility? Check your dealership.',
      action: 'Run the free Auto Dealer check',
    },
  },
  'vendor-and-processor-contracts-under-dpdp': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Do you take consent before sharing data with vendors, and control their access? Check now.',
      action: 'Run the free DPDP check',
    },
  },
  'vendor-contracts-indemnity-insurance-certificates-and-back-to-back-risk': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'An indemnity does not cover your own defaults. Check your PF, ESI, gratuity and bonus position.',
      action: 'Run the free Statutory Health check',
    },
  },
  'vigil-mechanism-and-whistleblower-policy-requirements': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Policies in place? Check the payroll duties behind them: PF, ESI, gratuity and bonus.',
      action: 'Run the free Statutory Health check',
    },
  },
  'what-must-legally-appear-on-a-payslip-in-india': {
    assessment: SW,
    cluster: 'payroll-pf-esi',
    calculator: 'ctc',
    hook: {
      question: 'Payslips right? Check the PF, ESI, Professional Tax and wage records behind them.',
      action: 'Run the free State-wise check',
    },
  },
  'what-the-labour-codes-will-cost-a-50-person-company': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'At 50 people, which Labour Code costs apply to you? Check your gaps before you budget.',
      action: 'Run the free Labour Code check',
    },
  },
  'what-triggers-a-labour-inspection-and-what-happens-next': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'If an inspector came this week, would your PF, ESI, bonus and gratuity records be ready?',
      action: 'Run the free Statutory Health check',
    },
  },
  'which-compliance-failures-can-actually-send-a-director-to-jail': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'Are PF and ESI deducted and deposited on time in your company? Check before it becomes personal.',
      action: 'Run the free Statutory Health check',
    },
  },
  'white-label-compliance-reports-for-cas-cs-lawyers-and-consultants': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Try it on one client: run a statutory check and see the summary before you pay for a report.',
      action: 'Run the free Statutory Health check',
    },
  },
  'winding-up-the-compliance-steps-to-close-a-company-cleanly': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Closing down? Check for open PF, ESI, gratuity and bonus dues before you apply.',
      action: 'Run the free Statutory Health check',
    },
  },
  'women-in-night-shifts-consent-and-safety-conditions': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Women working after 7 PM? Check your safety and transport arrangements in minutes.',
      action: 'Run the free Labour Code check',
    },
  },
  'working-hours-the-4-day-week-and-the-48-hour-cap': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Are working hours within 8 a day and 48 a week, with overtime at 2x? Check your rosters.',
      action: 'Run the free Labour Code check',
    },
  },
  'workshop-safety-used-oil-batteries-and-hazardous-waste': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Is your waste authorisation valid, and do used oil and batteries go to registered recyclers?',
      action: 'Run the free Auto Dealer check',
    },
  },
  'writing-a-dpdp-consent-notice-with-examples-in-plain-english': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Written the notice? Check your consent records, withdrawal and data security as well.',
      action: 'Run the free DPDP check',
    },
  },
  'you-just-hit-10-employees-heres-what-just-became-mandatory': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'At 10 employees, is ESI registered and gratuity recorded? Check your position in minutes.',
      action: 'Run the free Statutory Health check',
    },
  },
  'you-just-hit-20-employees-heres-what-just-became-mandatory': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'At 20 employees, is EPF registered and bonus planned? Check your position in minutes.',
      action: 'Run the free Statutory Health check',
    },
  },
  'your-employee-data-is-personal-data-dpdp-for-hr-teams': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: "Who can open your employees' Aadhaar and salary files? Check your DPDP position.",
      action: 'Run the free DPDP check',
    },
  },
  'your-first-enterprise-customers-security-questionnaire': {
    assessment: DPDP,
    cluster: 'dpdp',
    hook: {
      question: 'Got a security questionnaire? Check your DPDP gaps first and answer with confidence.',
      action: 'Run the free DPDP check',
    },
  },
  'your-first-international-hire-eor-vs-entity': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Before you hire abroad, check that PF, ESI, gratuity and bonus are right for your India team.',
      action: 'Run the free Statutory Health check',
    },
  },
  'zed-certification-for-services-msmes-what-the-new-plan-means': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'Preparing for ZED? Get GST, labour and state registrations in order first. Check yours now.',
      action: 'Run the free State-wise check',
    },
  },
}

/** Cluster a post falls into when it isn't in the map yet. */
export const ASSESSMENT_DEFAULT_CLUSTER: Record<AssessmentType, BlogCluster> = {
  [SH]: 'business-compliance',
  [LC]: 'labour-codes',
  [DPDP]: 'dpdp',
  [SW]: 'state-compliance',
  [FOOD]: 'food-business',
  [POSH]: 'posh',
  [AUTO]: 'auto-dealers',
  [GST]: 'gst',
}

/**
 * CTA entry for a post. Falls back to the post's `relatedAssessment`
 * frontmatter (then Statutory Health) for posts not yet in the map.
 */
export function getBlogCta(slug: string, fallbackAssessment?: AssessmentType): BlogCtaEntry {
  const entry = BLOG_CTA_MAP[slug]
  if (entry) return entry
  const assessment = fallbackAssessment ?? SH
  return { assessment, cluster: ASSESSMENT_DEFAULT_CLUSTER[assessment] }
}
