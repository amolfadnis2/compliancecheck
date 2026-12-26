import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { LABOUR_CODE_TEXT } from '@/lib/constants/official-links'
import type { BusinessInput, PenaltyRule } from './types'

/** Date every amount below was last checked against the text of the law. */
export const PENALTIES_CHECKED_ON = '2026-12-26'

export const DPDP_START = '2027-05-13'

const POSH_ACT = 'https://wcd.gov.in/documents/uploaded/1710219823.pdf'
const DPDP_ACT = 'https://www.meity.gov.in/data-protection-framework'
/** Jan Vishwas (Amendment of Provisions) Act, 2023, Schedule entry 35: raised the Section 63 fine and removed jail. */
export const JAN_VISHWAS_2023 = 'https://egazette.gov.in/WriteReadData/2023/248047.pdf'
/** S.O. 4834(E): entry 35 in force from 8 November 2023. */
export const JAN_VISHWAS_FOOD_START = 'https://egazette.gov.in/WriteReadData/2023/249951.pdf'

/**
 * GST late-fee cap per return for the turnover band (Notifications 19/2021 and
 * 20/2021-Central Tax). Bands straddle the legal limits, so the higher cap is shown.
 */
export function gstLateFeeCap(annualTurnoverCr: number): number {
  if (annualTurnoverCr < 0.4) return 2_000
  if (annualTurnoverCr < 2) return 5_000
  return 10_000
}

const CHILDREN_DATA_SECTORS: BusinessInput['industry'][] = ['edtech', 'healthcare']

export const PENALTY_RULES: PenaltyRule[] = [
  {
    id: 'pf_not_paid',
    law: 'PF (Code on Social Security)',
    violation: 'PF contributions not paid',
    appliesIf: (i) => i.employeeCount >= 20,
    governmentRef: 'Code on Social Security 2020, Sections 133 and 134',
    officialLink: LABOUR_CODE_TEXT.SOCIAL_SECURITY,
    maxFine: 100_000,
    fine: '₹1 lakh if PF was deducted from wages but not deposited; ₹50,000 in other cases. A repeat offence: ₹3 lakh.',
    jail: '1 to 3 years if deducted from wages; 2 to 6 months in other cases',
    fix: 'Pay PF by the 15th of the next month. If you have paid late, our late payment calculator works out the interest and damages.',
    assessment: ASSESSMENT_TYPES.STATUTORY_HEALTH,
  },
  {
    id: 'esi_not_paid',
    law: 'ESIC (Code on Social Security)',
    violation: 'ESI contributions not paid',
    appliesIf: (i) => i.employeeCount >= 10,
    governmentRef: 'Code on Social Security 2020, Sections 133 and 134',
    officialLink: LABOUR_CODE_TEXT.SOCIAL_SECURITY,
    maxFine: 100_000,
    fine: '₹1 lakh if ESI was deducted from wages but not deposited; ₹50,000 in other cases. A repeat offence: ₹3 lakh.',
    jail: '1 to 3 years if deducted from wages; 2 to 6 months in other cases',
    fix: 'Pay ESI by the 15th of the next month for every employee earning up to ₹21,000 a month.',
    assessment: ASSESSMENT_TYPES.STATUTORY_HEALTH,
  },
  {
    id: 'gratuity_not_paid',
    law: 'Gratuity (Code on Social Security)',
    violation: 'Gratuity not paid to an eligible employee',
    appliesIf: (i) => i.employeeCount >= 10,
    governmentRef: 'Code on Social Security 2020, Section 133',
    officialLink: LABOUR_CODE_TEXT.SOCIAL_SECURITY,
    maxFine: 50_000,
    fine: 'Up to ₹50,000',
    jail: 'Up to 1 year',
    fix: 'Pay gratuity within 30 days of it becoming due.',
    assessment: ASSESSMENT_TYPES.STATUTORY_HEALTH,
  },
  {
    id: 'wages_underpaid',
    law: 'Code on Wages 2019',
    violation: 'Paying less than the wages due',
    appliesIf: () => true,
    governmentRef: 'Code on Wages 2019, Section 54',
    officialLink: LABOUR_CODE_TEXT.WAGES,
    maxFine: 50_000,
    fine: 'Up to ₹50,000. A repeat within 5 years: up to ₹1 lakh.',
    jail: 'Up to 3 months, for a repeat within 5 years only',
    fix: 'Check every salary against the minimum wage for your state, and your pay structure against the 50% wage rule.',
    assessment: ASSESSMENT_TYPES.LABOUR_CODE,
  },
  {
    id: 'workplace_safety',
    law: 'OSH Code 2020',
    violation: 'Breaking workplace safety, health or working-condition rules',
    appliesIf: (i) => i.employeeCount >= 10,
    governmentRef: 'OSH Code 2020, Sections 94 and 110',
    officialLink: LABOUR_CODE_TEXT.OSH,
    maxFine: 300_000,
    fine: '₹2 lakh to ₹3 lakh. You normally get 30 days to fix the problem first.',
    fix: 'Check registration, appointment letters, working hours, health check-ups and safety arrangements.',
    assessment: ASSESSMENT_TYPES.LABOUR_CODE,
  },
  {
    id: 'hazardous_process',
    law: 'OSH Code 2020',
    violation: 'Breaking the rules for hazardous processes',
    appliesIf: (i) => i.industry === 'manufacturing' && i.employeeCount >= 10,
    governmentRef: 'OSH Code 2020, Section 102',
    officialLink: LABOUR_CODE_TEXT.OSH,
    maxFine: 500_000,
    fine: 'Up to ₹5 lakh, plus up to ₹25,000 a day if it continues',
    jail: 'Up to 2 years',
    onlyIf: 'your factory runs a hazardous process',
    fix: 'Confirm whether your process is listed as hazardous, then check disclosures, health records and the safety committee.',
    assessment: ASSESSMENT_TYPES.LABOUR_CODE,
  },
  {
    id: 'standing_orders',
    law: 'Industrial Relations Code 2020',
    violation: 'No certified standing orders',
    appliesIf: (i) => i.employeeCount >= 300,
    governmentRef: 'Industrial Relations Code 2020, Sections 28 and 86',
    officialLink: LABOUR_CODE_TEXT.INDUSTRIAL_RELATIONS,
    maxFine: 200_000,
    fine: '₹50,000 to ₹2 lakh, plus ₹2,000 a day if it continues',
    fix: 'Adopt the model standing orders or get your own certified.',
    assessment: ASSESSMENT_TYPES.LABOUR_CODE,
  },
  {
    id: 'posh_no_committee',
    law: 'POSH Act 2013',
    violation: 'No Internal Committee',
    appliesIf: (i) => i.employeeCount >= 10,
    governmentRef: 'POSH Act 2013, Section 26',
    officialLink: POSH_ACT,
    maxFine: 50_000,
    fine: 'Up to ₹50,000. A repeat: double the fine, and your business licence can be cancelled.',
    fix: 'Set up an Internal Committee with an external member at every office with 10 or more workers.',
    assessment: ASSESSMENT_TYPES.POSH,
  },
  {
    id: 'posh_not_reported',
    law: 'POSH Act 2013',
    violation: 'POSH cases left out of the annual report',
    appliesIf: (i) => i.employeeCount >= 10,
    governmentRef: 'POSH Act 2013, Sections 22 and 26',
    officialLink: POSH_ACT,
    maxFine: 50_000,
    fine: 'Up to ₹50,000',
    fix: 'Include the number of cases filed and closed in your annual report, or report it to the District Officer.',
    assessment: ASSESSMENT_TYPES.POSH,
  },
  {
    id: 'gst_late_return',
    law: 'GST',
    violation: 'GSTR-1 or GSTR-3B filed late',
    appliesIf: () => true,
    governmentRef: 'CGST Act 2017, Sections 47 and 50; Notifications 19/2021 and 20/2021-Central Tax',
    officialLink: 'https://www.gst.gov.in',
    // Replaced per business by gstLateFeeCap() in calculateExposure.
    maxFine: 10_000,
    fine: '₹50 a day (₹20 for a nil return), plus 18% yearly interest on tax paid late',
    onlyIf: 'you are registered for GST',
    fix: 'File GSTR-1 and GSTR-3B by their due dates, even for a month with no sales.',
    assessment: ASSESSMENT_TYPES.GST_COMPLIANCE,
  },
  {
    id: 'company_late_forms',
    law: 'Companies Act 2013',
    violation: 'Annual accounts or annual return filed late',
    appliesIf: () => true,
    governmentRef: 'Companies Act 2013, Section 403; Companies (Registration Offices and Fees) Rules 2014',
    officialLink: 'https://www.mca.gov.in',
    maxFine: null,
    fine: '₹100 a day for each form, with no upper limit',
    onlyIf: 'your business is a registered company',
    fix: 'File AOC-4 within 30 days and MGT-7 within 60 days of your annual general meeting.',
    assessment: null,
  },
  {
    id: 'food_no_licence',
    law: 'Food Safety and Standards Act 2006',
    violation: 'Running a food business without a licence',
    appliesIf: (i) => i.industry === 'food',
    governmentRef: 'Food Safety and Standards Act 2006, Section 63, as amended by the Jan Vishwas Act 2023',
    officialLink: JAN_VISHWAS_2023,
    maxFine: 1_000_000,
    fine: 'Up to ₹10 lakh',
    fix: 'Apply for or renew your FSSAI licence on the FoSCoS portal and display it at your premises.',
    assessment: ASSESSMENT_TYPES.FOOD_BUSINESS,
  },
  {
    id: 'dpdp_security',
    law: 'DPDP Act 2023',
    violation: 'No reasonable security safeguards for personal data',
    appliesIf: (i) => i.processesPersonalData,
    governmentRef: 'DPDP Act 2023, Section 33 and Schedule',
    officialLink: DPDP_ACT,
    maxFine: 2_500_000_000,
    fine: 'Up to ₹250 crore',
    startsOn: DPDP_START,
    fix: 'List the personal data you hold, limit who can open it, and set up access logs and backups.',
    assessment: ASSESSMENT_TYPES.DPDP,
  },
  {
    id: 'dpdp_breach_notice',
    law: 'DPDP Act 2023',
    violation: 'Not reporting a data breach',
    appliesIf: (i) => i.processesPersonalData,
    governmentRef: 'DPDP Act 2023, Section 33 and Schedule',
    officialLink: DPDP_ACT,
    maxFine: 2_000_000_000,
    fine: 'Up to ₹200 crore',
    startsOn: DPDP_START,
    fix: 'Write a short plan for who tells the Data Protection Board and your customers after a breach.',
    assessment: ASSESSMENT_TYPES.DPDP,
  },
  {
    id: 'dpdp_children',
    law: 'DPDP Act 2023',
    violation: "Breaking the extra rules for children's data",
    appliesIf: (i) => i.processesPersonalData && CHILDREN_DATA_SECTORS.includes(i.industry),
    governmentRef: 'DPDP Act 2023, Section 33 and Schedule',
    officialLink: DPDP_ACT,
    maxFine: 2_000_000_000,
    fine: 'Up to ₹200 crore',
    startsOn: DPDP_START,
    fix: 'Find out where you hold data about under-18s and plan how you will get verifiable parental consent.',
    assessment: ASSESSMENT_TYPES.DPDP,
  },
  {
    id: 'dpdp_other',
    law: 'DPDP Act 2023',
    violation: 'Breaking any other duty, such as notice, consent or erasure',
    appliesIf: (i) => i.processesPersonalData,
    governmentRef: 'DPDP Act 2023, Section 33 and Schedule',
    officialLink: DPDP_ACT,
    maxFine: 500_000_000,
    fine: 'Up to ₹50 crore',
    startsOn: DPDP_START,
    fix: 'Prepare your privacy notice, consent wording and a way for people to see, correct or delete their data.',
    assessment: ASSESSMENT_TYPES.DPDP,
  },
]
