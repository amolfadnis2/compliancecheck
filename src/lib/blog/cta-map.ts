/**
 * Blog CTA map — the single place that decides, for every blog post:
 *   - which assessment its top / inline / end CTAs promote,
 *   - which free calculator (if any) it links to,
 *   - which topic cluster (hub page + "Related guides") it belongs to.
 *
 * Built from these topic rules (first match wins), then hand-reviewed:
 *   POSH posts -> POSH; auto-dealer posts -> Auto Dealer; restaurant / food
 *   posts -> Food Business; GST posts -> GST Compliance; DPDP posts -> DPDP;
 *   Professional Tax and state-specific posts -> State-wise; factory licence, canteen / creche,
 *   DG sets, BOCW -> Statutory Health; leave, PF/ESI, gratuity, standing
 *   orders, contract labour, registers, Labour Code mapping -> Labour Code;
 *   everything else -> Statutory Health.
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
 * top and inline CTAs. Only promise what the linked assessment checks.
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
  'anti-bribery-obligations-when-you-deal-with-government-buyers': { assessment: SH, cluster: 'business-compliance' },
  'anti-retaliation-the-posh-obligation-nobody-documents': { assessment: POSH, cluster: 'posh' },
  'appointment-letters-are-now-mandatory-for-every-employee': { assessment: LC, cluster: 'labour-codes' },
  'apprentices-act-penalties-2026-what-employers-must-do': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Counting apprentices? Check wages, social security and working conditions for the rest of your team too.',
      action: 'Check your Labour Code readiness',
    },
  },
  'are-you-a-significant-data-fiduciary': { assessment: DPDP, cluster: 'dpdp' },
  'bocw-cess-and-construction-worker-registration': { assessment: SH, cluster: 'business-compliance' },
  'boilers-lifts-and-pressure-vessels-certification-and-renewals': { assessment: SH, cluster: 'business-compliance' },
  'books-of-account-what-to-keep-and-for-how-many-years': { assessment: SH, cluster: 'business-compliance' },
  'building-a-posh-policy-that-isnt-boilerplate': { assessment: POSH, cluster: 'posh' },
  'ca-vs-labour-consultant-vs-compliance-platform-who-does-what': { assessment: SH, cluster: 'business-compliance' },
  'canteen-creche-and-restroom-thresholds-explained': {
    assessment: LC,
    cluster: 'business-compliance',
    hook: {
      question: 'Crossed 100 workers, counting contract staff? Check your canteen duty and the other Labour Code obligations that switch on with headcount.',
      action: 'Run the free Labour Code check',
    },
  },
  'cctv-biometric-attendance-and-employee-monitoring-under-dpdp': { assessment: DPDP, cluster: 'dpdp' },
  'cgst-amendment-bill-2026-clause-by-clause-for-tax-professionals': {
    assessment: GST,
    cluster: 'gst',
    hook: {
      question: 'Reviewing a client before April 2027? Check past returns, open notices, ITC and reverse charge in one guided GST check.',
      action: 'Run the GST Health Check',
    },
  },
  'childrens-data-and-age-verification-under-dpdp': { assessment: DPDP, cluster: 'dpdp' },
  'cloud-kitchen-compliance-from-day-one': { assessment: FOOD, cluster: 'food-business' },
  'company-vehicle-fleets-insurance-and-driver-liability': { assessment: AUTO, cluster: 'auto-dealers' },
  'compliance-due-diligence-what-investors-actually-check': { assessment: SH, cluster: 'business-compliance' },
  'compliance-software-what-to-actually-look-for': { assessment: SH, cluster: 'business-compliance' },
  'compounding-of-offences-settling-without-prosecution': { assessment: SH, cluster: 'business-compliance', calculator: 'penalty' },
  'constituting-an-icc-the-six-mistakes-that-void-it': { assessment: POSH, cluster: 'posh' },
  'contract-labour-when-the-principal-employer-pays-the-pf': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf-esi-pt' },
  'converting-contractors-to-employees-the-compliance-playbook': { assessment: SH, cluster: 'business-compliance' },
  'cookie-consent-and-website-compliance-in-india': { assessment: DPDP, cluster: 'dpdp' },
  'countdown-to-13-may-2027-the-dpdp-compliance-roadmap': { assessment: DPDP, cluster: 'dpdp' },
  'cross-border-data-transfer-under-dpdp': { assessment: DPDP, cluster: 'dpdp' },
  'crossing-100-employees-standing-orders-and-works-committees': { assessment: LC, cluster: 'labour-codes' },
  'crossing-300-employees-retrenchment-approval-and-more': { assessment: LC, cluster: 'labour-codes' },
  'crossing-50-employees-creche-canteen-and-what-else': { assessment: SH, cluster: 'business-compliance' },
  'crossing-rs-1-5-cr-rs-5-cr-rs-40-cr-turnover-what-triggers-what': { assessment: SH, cluster: 'business-compliance' },
  'csr-applicability-the-three-thresholds': { assessment: SH, cluster: 'business-compliance' },
  'ctc-vs-in-hand-salary-where-your-money-actually-goes': { assessment: SH, cluster: 'payroll-pf-esi', calculator: 'ctc' },
  'cyber-insurance-and-dpdp-penalties-are-regulatory-fines-insurable': { assessment: DPDP, cluster: 'dpdp', calculator: 'penalty' },
  'd-o-insurance-for-indian-founders-and-directors': { assessment: SH, cluster: 'business-compliance' },
  'data-breach-notification-under-dpdp-the-72-hour-drill': { assessment: DPDP, cluster: 'dpdp' },
  'data-retention-and-erasure-schedules-that-actually-hold-up': { assessment: DPDP, cluster: 'dpdp' },
  'dealer-customer-data-under-dpdp-leads-finance-and-insurance': { assessment: AUTO, cluster: 'auto-dealers' },
  'dealer-principal-personal-liability-where-it-bites': { assessment: AUTO, cluster: 'auto-dealers' },
  'dealer-trade-certificate-and-cmvr-obligations': { assessment: AUTO, cluster: 'auto-dealers' },
  'dg-sets-electrical-safety-and-building-nocs': {
    assessment: SW,
    cluster: 'business-compliance',
    hook: {
      question: 'DG set papers in order? Now check your other state registrations: Shops Act, Professional Tax and Labour Welfare Fund.',
      action: 'Check your state, free summary',
    },
  },
  'digital-wage-payment-the-end-of-cash-salaries': { assessment: SH, cluster: 'payroll-pf-esi' },
  'director-and-officer-personal-liability-explained': { assessment: SH, cluster: 'business-compliance' },
  'director-kyc-and-din-compliance': { assessment: SH, cluster: 'business-compliance' },
  'do-you-need-a-data-protection-officer': { assessment: DPDP, cluster: 'dpdp' },
  'do-you-need-an-internal-committee-posh-applicability-at-10-employees': { assessment: POSH, cluster: 'posh' },
  'do-you-still-need-to-comply-with-the-spdi-rules': { assessment: DPDP, cluster: 'dpdp' },
  'dpdp-act-2023-readiness-checklist': { assessment: DPDP, cluster: 'dpdp' },
  'dpdp-gap-assessment-vs-maturity-model': { assessment: DPDP, cluster: 'dpdp' },
  'dpdp-compliance-for-saas-companies-selling-to-enterprises': { assessment: DPDP, cluster: 'dpdp' },
  'dpdp-for-auto-dealers-customer-data-finance-and-insurance-leads': { assessment: AUTO, cluster: 'auto-dealers' },
  'dpdp-for-clinics-hospitals-and-health-apps': { assessment: DPDP, cluster: 'dpdp' },
  'dpdp-for-d2c-and-e-commerce': { assessment: DPDP, cluster: 'dpdp' },
  'dpdp-readiness-in-30-days-the-sme-sprint-plan': { assessment: DPDP, cluster: 'dpdp' },
  'dpdp-vs-gdpr-a-side-by-side-for-companies-that-do-both': { assessment: DPDP, cluster: 'dpdp' },
  'dpdp-vs-the-old-spdi-rules-what-actually-changed': { assessment: DPDP, cluster: 'dpdp' },
  'e-invoicing-applicability-and-the-30-day-irp-rule': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-registration',
    hook: {
      question: 'Crossed the e-invoice threshold? Check IRN generation, e-way bills and the rest of your GST process in one guided check.',
      action: 'Run the GST Health Check',
    },
  },
  'edli-vs-term-life-what-your-pf-already-covers': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf' },
  'emergency-drills-and-evacuation-records-inspectors-ask-for': { assessment: SH, cluster: 'business-compliance' },
  'employee-records-what-to-keep-and-for-how-long': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Are your PF, ESI, gratuity and bonus in order before an inspector asks? Check them, plus Professional Tax, in 12 yes/no questions.',
      action: 'Check your records, free',
    },
  },
  'employee-vs-consultant-vs-contractor-how-india-draws-the-line': { assessment: SH, cluster: 'business-compliance', calculator: 'penalty' },
  'employee-vs-contractor-misclassification-the-real-exposure': { assessment: SH, cluster: 'business-compliance' },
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
  'epf-scheme-2026-what-actually-changed-for-employers': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf-esi-pt' },
  'epf-vs-esic-what-each-one-actually-covers': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf-esi-pt' },
  'equal-pay-and-gender-wage-gap-obligations-under-the-code-on-wages': { assessment: LC, cluster: 'labour-codes' },
  'esic-2026-coverage-now-extends-to-it-bpo-and-commercial-offices': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf-esi-pt' },
  'esic-inspections-damages-and-interest': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'penalty' },
  'esop-compliance-grants-filings-and-tax': { assessment: SH, cluster: 'business-compliance' },
  'ev-dealerships-charging-infrastructure-and-battery-compliance': { assessment: AUTO, cluster: 'auto-dealers' },
  'every-labour-law-penalty-in-one-table': { assessment: SH, cluster: 'business-compliance', calculator: 'penalty' },
  'extended-warranties-and-service-contracts-are-you-selling-insurance': { assessment: AUTO, cluster: 'auto-dealers' },
  'factory-licence-under-the-osh-code-thresholds-and-process': {
    assessment: SH,
    cluster: 'business-compliance',
    hook: {
      question: 'Crossed 20 workers? That is also when PF applies. Check PF, ESI, Professional Tax, gratuity and bonus in 12 yes/no questions.',
      action: 'Check your statutory basics, free',
    },
  },
  'fema-and-fdi-reporting-for-funded-startups': { assessment: SH, cluster: 'business-compliance' },
  'fidelity-and-crime-insurance-employee-fraud-cover': { assessment: SH, cluster: 'business-compliance' },
  'final-central-rules-vs-the-december-draft-what-changed': { assessment: LC, cluster: 'labour-codes' },
  'fire-and-burglary-cover-reading-your-policys-compliance-warranties': { assessment: SH, cluster: 'business-compliance' },
  'fire-and-safety-compliance-for-coworking-spaces-and-malls': { assessment: SH, cluster: 'business-compliance' },
  'fire-noc-in-india-who-needs-one-and-how-to-get-it': { assessment: SH, cluster: 'business-compliance' },
  'fire-noc-renewal-and-the-occupancy-certificate-trap': { assessment: SH, cluster: 'business-compliance' },
  'fire-safety-audit-checklist-for-offices-shops-and-restaurants': { assessment: SH, cluster: 'business-compliance' },
  'fixed-term-employment-gratuity-after-one-year': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'gratuity' },
  'food-labelling-and-display-regulations': { assessment: FOOD, cluster: 'food-business' },
  'fostac-training-who-needs-a-certified-food-safety-supervisor': { assessment: FOOD, cluster: 'food-business' },
  'free-vs-paid-compliance-assessments-what-you-actually-get': { assessment: SH, cluster: 'business-compliance' },
  'fssai-license-2026-food-business-guide': { assessment: FOOD, cluster: 'food-business' },
  'fssai-penalties-improvement-notices-and-product-recalls': { assessment: FOOD, cluster: 'food-business', calculator: 'penalty' },
  'fssai-registration-vs-state-licence-vs-central-licence': { assessment: FOOD, cluster: 'food-business' },
  'full-and-final-settlement-the-two-day-rule-nobody-follows': { assessment: SH, cluster: 'payroll-pf-esi', calculator: 'gratuity' },
  'gig-and-platform-workers-what-aggregators-now-owe': { assessment: LC, cluster: 'labour-codes' },
  'gratuity-calculation-explained-with-the-labour-code-formula': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'gratuity' },
  'gratuity-vs-superannuation-vs-nps-how-they-actually-differ': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'gratuity' },
  'group-health-insurance-for-employees-mandate-or-myth': { assessment: SH, cluster: 'business-compliance' },
  'gst-amendment-bills-2026-what-changes-for-small-businesses': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-late-fee',
    hook: {
      question: 'Any old GSTR-1 or GSTR-3B still unfiled? Check your returns, ITC and notices before the filing window gets shorter.',
      action: 'Check your GST filing',
    },
  },
  'gst-and-tcs-on-vehicle-sales': { assessment: AUTO, cluster: 'auto-dealers' },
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
  'gst-registration-thresholds-for-small-businesses': { assessment: GST, cluster: 'gst', calculator: 'gst-registration' },
  'gstr-9-and-9c-annual-return-who-must-file': {
    assessment: GST,
    cluster: 'gst',
    calculator: 'gst-late-fee',
    hook: {
      question: 'Does your GSTR-9 match your books, your GSTR-1 and your 3B? Check the whole year before the annual return locks it in.',
      action: 'Run the GST Health Check',
    },
  },
  'handling-a-complaint-found-to-be-false': { assessment: POSH, cluster: 'posh' },
  'handling-a-data-principal-rights-request-the-dsar-workflow': { assessment: DPDP, cluster: 'dpdp' },
  'hazardous-waste-rules-for-workshops-and-small-units': { assessment: SH, cluster: 'business-compliance' },
  'hiring-remote-employees-in-other-states-pt-lwf-and-s-e': { assessment: SW, cluster: 'state-compliance', calculator: 'pf-esi-pt' },
  'hiring-your-first-employee-in-india-the-legal-checklist': { assessment: SH, cluster: 'business-compliance' },
  'home-based-food-businesses-the-minimum-legal-setup': { assessment: FOOD, cluster: 'food-business' },
  'how-the-labour-codes-change-your-employees-take-home-pay': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'ctc' },
  'hygiene-rating-and-third-party-fssai-audits': { assessment: FOOD, cluster: 'food-business' },
  'icc-vs-local-committee-which-one-handles-your-posh-complaint': { assessment: POSH, cluster: 'posh' },
  'igst-amendment-bill-2026-export-of-services': {
    assessment: GST,
    cluster: 'gst',
    hook: {
      question: 'Buying or selling services across borders? Check reverse charge, e-invoicing, ITC and return filing in one guided GST check.',
      action: 'Run the GST Health Check',
    },
  },
  'importing-or-exporting-food-licences-and-clearances': { assessment: FOOD, cluster: 'food-business' },
  'in-force-vs-not-yet-what-actually-applies-to-you-today': { assessment: LC, cluster: 'labour-codes' },
  'in-house-vs-outsourced-payroll-what-actually-changes': { assessment: SH, cluster: 'payroll-pf-esi' },
  'insurance-wont-save-you-from-these-five-compliance-failures': { assessment: SH, cluster: 'business-compliance' },
  'interns-apprentices-and-consultants-do-you-owe-pf-and-esi': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf-esi-pt' },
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
  'labour-codes-2025-employer-checklist': { assessment: LC, cluster: 'labour-codes' },
  'labour-codes-9-things-hr-must-fix-in-the-next-90-days': { assessment: LC, cluster: 'labour-codes' },
  'labour-codes-state-tracker-which-states-have-notified-rules': { assessment: SW, cluster: 'state-compliance' },
  'labour-compliance-for-restaurants-the-part-everyone-forgets': { assessment: FOOD, cluster: 'food-business' },
  'labour-welfare-fund-rates-due-dates-and-which-states-have-one': { assessment: SW, cluster: 'state-compliance' },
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
  'liquor-licence-a-state-by-state-reality-check': { assessment: FOOD, cluster: 'food-business' },
  'maternity-benefit-act-26-weeks-creche-rules-and-what-employers-miss': { assessment: LC, cluster: 'labour-codes' },
  'minimum-wages-under-the-code-on-wages-a-state-wise-overview': { assessment: SW, cluster: 'state-compliance' },
  'misp-rules-what-dealers-can-and-cannot-do-when-selling-insurance': { assessment: AUTO, cluster: 'auto-dealers' },
  'motor-vehicles-act-changes-2026-for-dealers-and-fleets': {
    assessment: AUTO,
    cluster: 'auto-dealers',
    hook: {
      question: 'Run a dealership? Check your Trade Certificate, insurance selling, labour and data protection duties in one place.',
      action: 'Check your dealership',
    },
  },
  'multi-state-employers-surviving-28-different-rule-timelines': { assessment: SW, cluster: 'state-compliance' },
  'notice-pay-garden-leave-and-enforceable-notice-periods': { assessment: LC, cluster: 'labour-codes' },
  'old-labour-acts-vs-new-labour-codes-clause-by-clause': { assessment: LC, cluster: 'labour-codes', calculator: 'penalty' },
  'onboarding-a-new-employee-the-12-statutory-steps': { assessment: SH, cluster: 'business-compliance' },
  'opening-an-office-in-a-second-state-the-compliance-checklist': { assessment: SW, cluster: 'state-compliance' },
  'opening-your-first-factory-the-compliance-checklist': { assessment: SH, cluster: 'business-compliance' },
  'overtime-pay-rules-in-india-double-wages-caps-and-records': { assessment: SH, cluster: 'payroll-pf-esi' },
  'payment-of-bonus-act-who-qualifies-and-how-much': { assessment: SH, cluster: 'payroll-pf-esi' },
  'perpetual-fssai-licences-do-you-still-have-to-renew': { assessment: FOOD, cluster: 'food-business' },
  'pf-calculator-how-much-epf-will-you-retire-with': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf' },
  'pf-esi-applicability-employer-guide': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf-esi-pt' },
  'pf-withdrawal-and-transfer-what-hr-is-actually-responsible-for': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf' },
  'pollution-board-consent-cte-cto-and-who-needs-them': { assessment: SH, cluster: 'business-compliance' },
  'posh-act-icc-requirements': { assessment: POSH, cluster: 'posh' },
  'posh-annual-report-deadline-format-and-board-report-disclosure': { assessment: POSH, cluster: 'posh' },
  'posh-faq-internal-committee-questions-answered': { assessment: POSH, cluster: 'posh' },
  'posh-for-remote-and-hybrid-teams-where-does-workplace-end': { assessment: POSH, cluster: 'posh' },
  'posh-in-schools-hospitals-and-ngos': { assessment: POSH, cluster: 'posh' },
  'posh-penalties-fines-licence-cancellation-and-contempt-risk': { assessment: POSH, cluster: 'posh', calculator: 'penalty' },
  'posh-training-how-often-for-whom-and-what-records-to-keep': { assessment: POSH, cluster: 'posh' },
  'pre-owned-vehicle-sales-disclosure-and-title-obligations': { assessment: AUTO, cluster: 'auto-dealers' },
  'preparing-for-acquisition-compliance-skeletons-to-clear-first': { assessment: SH, cluster: 'business-compliance' },
  'product-liability-and-recall-cover-for-food-and-manufacturing': { assessment: FOOD, cluster: 'food-business' },
  'professional-tax-state-wise-guide': { assessment: SW, cluster: 'state-compliance', calculator: 'pf-esi-pt' },
  'public-liability-insurance-act-mandatory-cover-for-hazardous-units': { assessment: SH, cluster: 'business-compliance' },
  'raising-your-first-round-the-compliance-diligence-pack': { assessment: SH, cluster: 'business-compliance' },
  'reporting-a-workplace-accident-forms-deadlines-compensation': { assessment: SH, cluster: 'business-compliance' },
  'responding-to-a-show-cause-notice': { assessment: SH, cluster: 'business-compliance', calculator: 'penalty' },
  'retrenchment-and-layoffs-the-100-vs-300-employee-threshold': {
    assessment: LC,
    cluster: 'labour-codes',
    hook: {
      question: 'Restructuring, or growing towards 300 workers? See which Labour Code duties apply at your size: retrenchment, standing orders, wages, working hours.',
      action: 'Check your Labour Code duties, free',
    },
  },
  'retrospective-liability-why-well-fix-it-later-costs-more': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'penalty' },
  'risk-based-fssai-inspections-how-to-be-ready': { assessment: FOOD, cluster: 'food-business', calculator: 'penalty' },
  'roc-annual-filing-calendar-for-private-limited-companies': { assessment: SH, cluster: 'business-compliance' },
  'rs-250-crore-how-dpdp-penalties-are-actually-calculated': { assessment: DPDP, cluster: 'dpdp', calculator: 'penalty' },
  'safety-officers-and-safety-committees-the-headcount-triggers': { assessment: LC, cluster: 'labour-codes' },
  'salary-structure-design-that-survives-a-labour-inspection': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'ctc' },
  'selling-on-swiggy-and-zomato-the-compliance-documents-they-ask-for': { assessment: FOOD, cluster: 'food-business' },
  'she-box-registration-the-step-most-employers-have-skipped': { assessment: POSH, cluster: 'posh' },
  'shops-and-establishments-vs-factory-licence-which-applies-to-you': { assessment: SW, cluster: 'state-compliance' },
  'showroom-fire-noc-and-building-compliance': { assessment: AUTO, cluster: 'auto-dealers' },
  'shram-suvidha-and-the-unified-annual-return': { assessment: LC, cluster: 'labour-codes' },
  'single-registration-single-licence-single-return-the-promise-vs-reality': { assessment: LC, cluster: 'labour-codes' },
  'standing-orders-under-the-ir-code-who-needs-them': { assessment: LC, cluster: 'labour-codes' },
  'statutory-audit-vs-tax-audit-which-thresholds-apply': { assessment: SH, cluster: 'business-compliance' },
  'statutory-registers-every-indian-employer-must-maintain': { assessment: LC, cluster: 'labour-codes' },
  'street-vendors-are-now-deemed-registered-what-that-means': { assessment: FOOD, cluster: 'food-business' },
  'surviving-an-epfo-7a-inquiry': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'penalty' },
  'tds-on-salary-form-16-24q-and-the-employers-deadlines': { assessment: SH, cluster: 'payroll-pf-esi', calculator: 'ctc' },
  'tds-tcs-rate-chart-and-due-dates': { assessment: SH, cluster: 'business-compliance' },
  'technicians-contract-labour-and-pf-at-dealerships': { assessment: AUTO, cluster: 'auto-dealers' },
  'the-13-november-2026-consent-manager-deadline-what-every-business-must-do': { assessment: DPDP, cluster: 'dpdp' },
  'the-2027-master-compliance-calendar-all-laws-one-page': {
    assessment: SW,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: "Which of these deadlines apply to you? Check your state's Professional Tax, LWF and Shops Act obligations in one go.",
      action: 'Check your state compliance',
    },
  },
  'the-50-wages-rule-how-the-code-on-wages-rewrites-your-salary-structure': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'ctc' },
  'the-auto-dealership-compliance-checklist-labour-cmvr-misp-dpdp-fire': { assessment: AUTO, cluster: 'auto-dealers' },
  'the-complete-compliance-checklist-for-agritech-and-food-processing': { assessment: FOOD, cluster: 'food-business' },
  'the-complete-compliance-checklist-for-auto-dealerships-in-india': { assessment: AUTO, cluster: 'auto-dealers' },
  'the-complete-compliance-checklist-for-bpos-and-global-capability-centres': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-construction-companies-in-india': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-coworking-operators-in-india': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-d2c-and-e-commerce-brands': { assessment: DPDP, cluster: 'dpdp' },
  'the-complete-compliance-checklist-for-gig-and-delivery-platforms': { assessment: LC, cluster: 'labour-codes' },
  'the-complete-compliance-checklist-for-hospitals-and-clinics-in-india': {
    assessment: SH,
    cluster: 'business-compliance',
    calculator: 'penalty',
    hook: {
      question: 'Run a hospital or clinic? Check your staff side first: PF, ESI, Professional Tax, gratuity and bonus.',
      action: '12 yes/no questions, free summary',
    },
  },
  'the-complete-compliance-checklist-for-hotels-and-hospitality-in-india': { assessment: FOOD, cluster: 'food-business' },
  'the-complete-compliance-checklist-for-it-and-saas-startups-in-india': { assessment: DPDP, cluster: 'dpdp' },
  'the-complete-compliance-checklist-for-logistics-and-warehousing-in-india': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-manufacturing-smes-in-india': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-ngos-and-trusts-in-india': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-pharma-and-medical-devices': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-real-estate-and-rera-in-india': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-restaurants-and-qsrs-in-india': { assessment: FOOD, cluster: 'food-business' },
  'the-complete-compliance-checklist-for-retail-chains-in-india': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-salons-gyms-and-wellness-businesses': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-schools-and-edtech-in-india': { assessment: SH, cluster: 'business-compliance' },
  'the-complete-compliance-checklist-for-staffing-and-manpower-agencies': { assessment: LC, cluster: 'labour-codes', calculator: 'penalty' },
  'the-complete-restaurant-licence-stack-fssai-fire-trade-liquor-music': { assessment: FOOD, cluster: 'food-business' },
  'the-employers-payroll-compliance-calendar-month-by-month': { assessment: SH, cluster: 'payroll-pf-esi' },
  'the-external-member-who-qualifies-what-to-pay': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Appointing an external member? Check the rest of your Internal Committee too: presiding officer, members, written orders and fees.',
      action: 'Check your IC, free summary',
    },
  },
  'the-inspector-cum-facilitator-regime-what-inspections-look-like-now': { assessment: LC, cluster: 'labour-codes', calculator: 'penalty' },
  'the-msme-45-day-payment-rule-section-43b-h-and-what-it-does-to-your-vendors': { assessment: SH, cluster: 'business-compliance' },
  'the-new-definition-of-wages-the-one-change-that-moves-everything': { assessment: LC, cluster: 'labour-codes', calculator: 'ctc' },
  'the-new-rs-1-5-cr-rs-50-cr-thresholds-which-fssai-licence-do-you-need-now': { assessment: FOOD, cluster: 'food-business' },
  'the-osh-code-what-changed-for-factories-and-sites': { assessment: LC, cluster: 'labour-codes' },
  'the-posh-inquiry-step-by-step-the-90-day-timeline': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Could your Internal Committee finish an inquiry in 90 days? Check its constitution, training and how you track the timeline.',
      action: 'Check your IC for free',
    },
  },
  'the-real-cost-of-non-compliance-in-india': { assessment: SH, cluster: 'business-compliance', calculator: 'penalty' },
  'the-supreme-courts-district-wise-posh-survey-what-it-means-for-you': { assessment: POSH, cluster: 'posh' },
  'uan-kyc-and-pf-portability-the-employers-half-of-the-job': { assessment: LC, cluster: 'payroll-pf-esi', calculator: 'pf-esi-pt' },
  'udyam-registration-what-it-actually-gets-you': { assessment: SH, cluster: 'business-compliance' },
  'under-10-employees-you-still-have-posh-obligations-the-lcc-route': {
    assessment: POSH,
    cluster: 'posh',
    hook: {
      question: 'Under 10 employees? Check what POSH still asks of you, from the Local Committee details you must display to when your own IC becomes mandatory.',
      action: 'Check your POSH duties, free',
    },
  },
  'vehicle-scrappage-and-rvsf-registration': { assessment: AUTO, cluster: 'auto-dealers' },
  'vendor-and-processor-contracts-under-dpdp': { assessment: DPDP, cluster: 'dpdp' },
  'vendor-contracts-indemnity-insurance-certificates-and-back-to-back-risk': { assessment: SH, cluster: 'business-compliance' },
  'vigil-mechanism-and-whistleblower-policy-requirements': { assessment: SH, cluster: 'business-compliance' },
  'what-must-legally-appear-on-a-payslip-in-india': { assessment: SH, cluster: 'payroll-pf-esi', calculator: 'ctc' },
  'what-the-labour-codes-will-cost-a-50-person-company': { assessment: LC, cluster: 'labour-codes' },
  'what-triggers-a-labour-inspection-and-what-happens-next': { assessment: SH, cluster: 'business-compliance', calculator: 'penalty' },
  'which-compliance-failures-can-actually-send-a-director-to-jail': { assessment: SH, cluster: 'business-compliance', calculator: 'penalty' },
  'white-label-compliance-reports-for-cas-cs-lawyers-and-consultants': { assessment: SH, cluster: 'business-compliance' },
  'winding-up-the-compliance-steps-to-close-a-company-cleanly': { assessment: SH, cluster: 'business-compliance' },
  'women-in-night-shifts-consent-and-safety-conditions': { assessment: LC, cluster: 'labour-codes' },
  'working-hours-the-4-day-week-and-the-48-hour-cap': { assessment: LC, cluster: 'labour-codes' },
  'workshop-safety-used-oil-batteries-and-hazardous-waste': { assessment: AUTO, cluster: 'auto-dealers' },
  'writing-a-dpdp-consent-notice-with-examples-in-plain-english': { assessment: DPDP, cluster: 'dpdp' },
  'you-just-hit-10-employees-heres-what-just-became-mandatory': { assessment: SH, cluster: 'business-compliance' },
  'you-just-hit-20-employees-heres-what-just-became-mandatory': { assessment: SH, cluster: 'business-compliance' },
  'your-employee-data-is-personal-data-dpdp-for-hr-teams': { assessment: DPDP, cluster: 'dpdp' },
  'your-first-enterprise-customers-security-questionnaire': { assessment: DPDP, cluster: 'dpdp' },
  'your-first-international-hire-eor-vs-entity': { assessment: SH, cluster: 'business-compliance' },
  'zed-certification-for-services-msmes-what-the-new-plan-means': { assessment: SH, cluster: 'business-compliance' },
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
