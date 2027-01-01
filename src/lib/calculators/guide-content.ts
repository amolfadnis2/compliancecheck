/**
 * Server-rendered explainer content for the calculator pages (How it's
 * calculated, Worked example, Eligibility, FAQ, Related guides).
 *
 * Every figure here is read from the calculator modules' own constants, and the
 * worked examples are produced by running the real calculator functions on a
 * fixed sample input — so this copy can never drift from what the tool computes.
 * Do not hand-type rates, ceilings or thresholds into this file.
 */

import {
  EMPLOYMENT_TYPES,
  GRATUITY_CONSTANTS,
  calculateGratuity,
  formatCurrency,
} from '@/lib/calculators/gratuity-calculator'
import {
  EPF_CONSTANTS,
  ESI_CONSTANTS,
  getStatesWithoutPT,
} from '@/lib/calculators/ctc-calculator'
import * as OC from '@/lib/calculators/offer-compare'
import { ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'
import {
  PAYROLL_THRESHOLDS,
  calculatePayrollStatutory,
} from '@/lib/calculators/payroll-statutory-calculator'
import {
  ANNUAL_RETURN,
  COMPOSITION_75_LAKH_STATES,
  COMPOSITION_LIMITS,
  E_INVOICE,
  GST_RATES,
  INTEREST_RATE_PERCENT,
  LATE_FEE,
  REGISTRATION_THRESHOLDS,
  TEN_LAKH_STATES,
  TIME_BAR_YEARS,
  TWENTY_LAKH_GOODS_STATES,
  calculateGst,
  calculateLateReturn,
  checkRegistration,
} from '@/lib/calculators/gst'

export interface CalculatorGuideContent {
  /** Steps of the formula, in order. */
  howItWorks: string[]
  example: {
    intro: string
    rows: { label: string; value: string }[]
    result: string
  }
  eligibility: string[]
  faqs: { question: string; answer: string }[]
  /** Blog post slugs; missing slugs are skipped at render time. */
  relatedSlugs: string[]
  /** Other calculators worth linking to from this one. */
  relatedTools?: { href: string; label: string; description: string }[]
  /** Optional extra table of examples (e.g. common salaries), computed by the calculator. */
  examplesTable?: { heading: string; intro: string; columns: string[]; rows: string[][] }
  /** Assessment promoted by the end-of-page CTA. */
  assessment: AssessmentType
  /** Optional FAQ block in another language (rendered with its own `lang`, included in FAQPage JSON-LD). */
  localized?: { lang: string; heading: string; intro: string; faqs: { question: string; answer: string }[] }
}

const PF_CALCULATOR_LINK = {
  href: '/calculator/pf',
  label: 'PF calculator with salary hikes',
  description: 'See what your EPF grows to by retirement, your EPS pension and your real return as your salary rises.',
}

// getStatesWithoutPT() tests a monthly slab, so it also returns states that
// levy PT annually (e.g. Bihar). Keep only the ones the payroll calculator
// itself classifies as not levied.
function statesWithoutPT(): string[] {
  return getStatesWithoutPT().filter(
    (state) =>
      calculatePayrollStatutory({ state, employeeCount: 1, monthlyBasicDA: 0, monthlyGross: 50000 }).pt
        .status === 'not_levied'
  )
}

const pct = (rate: number) => `${Math.round(rate * 10000) / 100}%`
const inr = (n: number) => formatCurrency(Math.round(n))
const lakh = (n: number) => `${formatCurrency(n / 100000)} lakh`

function minYears(value: (typeof EMPLOYMENT_TYPES)[number]['value']): number {
  return EMPLOYMENT_TYPES.find((t) => t.value === value)?.minYears ?? 0
}

// ---------------------------------------------------------------------------
// Gratuity
// ---------------------------------------------------------------------------

function gratuityGuide(): CalculatorGuideContent {
  const { MULTIPLIER, DAYS_PER_MONTH, MAX_CEILING, MIN_EMPLOYEES, PAYMENT_DEADLINE_DAYS } =
    GRATUITY_CONSTANTS

  const sample = { basic: 40000, joined: '2016-04-01', left: '2026-03-31' }
  const r = calculateGratuity({
    employmentType: 'regular',
    lastDrawnBasicDA: sample.basic,
    dateOfJoining: new Date(sample.joined),
    lastWorkingDate: new Date(sample.left),
  })

  return {
    howItWorks: [
      `Gratuity = (${MULTIPLIER} × last drawn monthly Basic + DA × years of service) ÷ ${DAYS_PER_MONTH}.`,
      `${MULTIPLIER} is the number of days' wages paid per completed year of service, and ${DAYS_PER_MONTH} is the number of working days in a month used by the Act.`,
      'Wages means Basic + DA (plus any retaining allowance). If the other allowances are more than 50% of total pay, the excess is added back to wages before applying the formula.',
      'A final part-year of more than 6 months counts as a full year of service (Code on Social Security, 2020, Section 53(2)). Exactly 6 months does not. Both the joining date and the last working date are counted.',
      `The result is capped at the statutory ceiling of ${lakh(MAX_CEILING)}.`,
      `Gratuity must be paid within ${PAYMENT_DEADLINE_DAYS} days of becoming due.`,
    ],
    example: {
      intro: `A regular employee joined on ${new Date(sample.joined).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })} and leaves on ${new Date(sample.left).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}, with a last drawn Basic + DA of ${inr(sample.basic)} a month.`,
      rows: [
        {
          label: 'Service',
          value: `${r.serviceDetails.years} years, ${r.serviceDetails.months} months (counted as ${r.serviceDetails.totalYearsForCalculation} years)`,
        },
        { label: 'Daily wage', value: `${inr(sample.basic)} ÷ ${DAYS_PER_MONTH} = ${formatCurrency(r.breakdown.dailyWage)}` },
        { label: 'Days of wages', value: `${MULTIPLIER} × ${r.serviceDetails.totalYearsForCalculation} = ${r.breakdown.totalDays}` },
        { label: 'Formula', value: r.formula },
      ],
      result: `Gratuity payable: ${inr(r.cappedAmount)}${r.isCapped ? ' (capped at the statutory ceiling)' : ''}.`,
    },
    eligibility: [
      `The establishment must have had ${MIN_EMPLOYEES} or more employees on any day in the preceding 12 months.`,
      `Regular / permanent employees: at least ${minYears('regular')} years of continuous service.`,
      `Fixed-term employees: at least ${minYears('fixed_term')} year of service under the new Labour Codes (pro-rata).`,
      `Working journalists: at least ${minYears('journalist')} years of continuous service.`,
    ],
    faqs: [
      {
        question: 'What is the gratuity formula in India?',
        answer: `Gratuity = (${MULTIPLIER} × last drawn monthly Basic + DA × years of service) ÷ ${DAYS_PER_MONTH}, subject to a maximum of ${lakh(MAX_CEILING)}.`,
      },
      {
        question: 'Do allowances count as wages for gratuity?',
        answer: 'Normally no: wages are Basic + DA (plus any retaining allowance). But if HRA, special allowance and the other excluded components together exceed 50% of your total pay, the excess is added back to wages, which raises your gratuity. Enter your total monthly pay in the calculator to apply this.',
      },
      {
        question: 'How many years of service do I need to get gratuity?',
        answer: `Regular employees need ${minYears('regular')} years of continuous service. Fixed-term employees become eligible after ${minYears('fixed_term')} year under the new Labour Codes, and working journalists after ${minYears('journalist')} years.`,
      },
      {
        question: 'What is the maximum gratuity amount?',
        answer: `The statutory ceiling is ${lakh(MAX_CEILING)}. Any amount calculated above that is capped.`,
      },
      {
        question: 'Which employers have to pay gratuity?',
        answer: `Every establishment that had ${MIN_EMPLOYEES} or more employees on any day in the preceding 12 months.`,
      },
      {
        question: 'How soon must the employer pay gratuity?',
        answer: `Within ${PAYMENT_DEADLINE_DAYS} days of the gratuity becoming due.`,
      },
      {
        question: 'What is the 5-year rule for gratuity?',
        answer: `A regular employee becomes eligible only after ${minYears('regular')} years of continuous service with the same employer. The rule does not apply when employment ends because of death or disablement. This calculator checks eligibility on actual service (years plus months), then, for the amount, counts a final part-year of more than 6 months as a full year.`,
      },
      {
        question: 'How is gratuity calculated for fixed-term employees under the new Labour Code?',
        answer: `Fixed-term employees are eligible after ${minYears('fixed_term')} year of service and get gratuity pro-rata, using the same formula: (${MULTIPLIER} × last drawn wages × years) ÷ ${DAYS_PER_MONTH}. Choose "Fixed-Term Contract Employee" in the calculator.`,
      },
      {
        question: 'Do contract workers get gratuity?',
        answer: `Yes. A worker hired through a contractor is the contractor's employee for gratuity, and the same ${minYears('regular')}-year rule and formula apply. Choose "Contract Worker" in the calculator.`,
      },
      {
        question: 'Is DA included in gratuity?',
        answer: 'Yes. Gratuity is calculated on Basic + Dearness Allowance (DA). Under the Labour Codes, if HRA, special allowance and other excluded allowances exceed 50% of total pay, the excess is also added to wages.',
      },
      {
        question: 'What is the difference between gratuity and pension?',
        answer: 'Gratuity is a one-time lump sum the employer pays when you leave after the qualifying service. Pension is a monthly payment after retirement; in the private sector it usually comes from EPS (part of the employer PF contribution) or NPS, not from the employer directly. You can get both.',
      },
    ],
    assessment: ASSESSMENT_TYPES.STATUTORY_HEALTH,
    localized: {
      lang: 'hi',
      heading: 'ग्रेच्युटी कैलकुलेटर: हिंदी में सवाल-जवाब',
      intro: `ग्रेच्युटी का फ़ॉर्मूला: (${MULTIPLIER} × अंतिम मूल वेतन + DA × सेवा के वर्ष) ÷ ${DAYS_PER_MONTH}। अधिकतम सीमा ${lakh(MAX_CEILING)}। ऊपर के कैलकुलेटर में ज्वाइनिंग की तारीख और नौकरी छोड़ने की तारीख डालें।`,
      faqs: [
        {
          question: 'ग्रेच्युटी कितने साल बाद मिलती है?',
          answer: `नियमित (स्थायी) कर्मचारी को ${minYears('regular')} साल की लगातार सेवा के बाद ग्रेच्युटी मिलती है। नए लेबर कोड के तहत फिक्स्ड-टर्म कर्मचारी को ${minYears('fixed_term')} साल बाद ही मिलती है।`,
        },
        {
          question: 'ग्रेच्युटी की गणना कैसे करें?',
          answer: `अंतिम मासिक मूल वेतन + महंगाई भत्ता (DA) को ${MULTIPLIER} से और सेवा के वर्षों से गुणा करें, फिर ${DAYS_PER_MONTH} से भाग दें। उदाहरण: ₹40,000 × ${MULTIPLIER} × 10 ÷ ${DAYS_PER_MONTH} = ₹2,30,769।`,
        },
        {
          question: 'ग्रेच्युटी और पेंशन में क्या अंतर है?',
          answer: 'ग्रेच्युटी नौकरी छोड़ने पर नियोक्ता द्वारा दी जाने वाली एकमुश्त राशि है। पेंशन रिटायरमेंट के बाद हर महीने मिलने वाली राशि है, जो निजी क्षेत्र में आमतौर पर EPS या NPS से आती है। दोनों अलग-अलग मिल सकती हैं।',
        },
        {
          question: 'क्या ग्रेच्युटी पर टैक्स लगता है?',
          answer: `${lakh(MAX_CEILING)} तक की ग्रेच्युटी आमतौर पर टैक्स-फ्री है। 1 अप्रैल 2026 से यह नियम आयकर अधिनियम, 2025 की धारा 19(1) में है (पहले 1961 के अधिनियम की धारा 10(10))।`,
        },
      ],
    },
    relatedSlugs: [
      'gratuity-calculation-explained-with-the-labour-code-formula',
      'fixed-term-employment-gratuity-after-one-year',
      'gratuity-vs-superannuation-vs-nps-how-they-actually-differ',
    ],
    relatedTools: [PF_CALCULATOR_LINK],
  }
}

// ---------------------------------------------------------------------------
// CTC to in-hand
// ---------------------------------------------------------------------------

function ctcGuide(): CalculatorGuideContent {
  // Worked examples come from the 2026-27 offer engine (same code as the
  // calculator above), for a Pune offer with no variable pay, joining in a
  // month after the PF ceiling rose to its current level.
  const R = OC.RULES_2026_27
  const sample = { annualCTC: 1200000, city: 'pune' as const }
  const run = (ctc: number) =>
    OC.computeOffer({ ...OC.EMPTY_OFFER, mode: 'ctc_only', ctc, city: sample.city, joiningDate: '2027-04-01' }, OC.EMPTY_SHARED, R)
  const r = run(sample.annualCTC)
  const s = r.structure
  const best = r.steady.bestRegime
  const ceiling = OC.val(R, 'pf.wageCeiling').slice(-1)[0].amount
  const pf = OC.val(R, 'pf.rates')
  const esi = OC.val(R, 'esi')
  const hraR = OC.val(R, 'oldRegime.hra')
  const rebate = OC.val(R, 'newRegime.rebate')
  const regimeName = (x: 'old' | 'new') => (x === 'new' ? 'new' : 'old')

  // Common monthly CTCs people search for ("21000 ctc", "25000 salary annual ctc").
  const monthlyCtcs = [15000, 21000, 25000, 30000, 50000, 100000]
  const exampleRows = monthlyCtcs.map((m) => {
    const x = run(m * 12)
    const st = x.steady
    return {
      m,
      x,
      row: [
        inr(m),
        inr(m * 12),
        inr(st.income.fixedCash / 12),
        inr(st.employee.pf / 12),
        inr(st.employee.esi / 12),
        inr(st.employee.pt / 12),
        inr(st.fixedOnlyTax[st.bestRegime].total / 12),
        inr(x.monthlyInHand),
      ],
    }
  })
  const ex21 = exampleRows.find((e) => e.m === 21000)!
  const ex25 = exampleRows.find((e) => e.m === 25000)!

  return {
    examplesTable: {
      heading: 'CTC to in-hand salary examples (Tax Year 2026-27)',
      intro: `Monthly CTC for a job in ${OC.cityByCode(sample.city)!.name}, no variable pay, PF on the ${inr(ceiling)} ceiling, the better tax regime for each salary. Averages over a year; your payslip may differ by a few rupees.`,
      columns: ['Monthly CTC', 'Annual CTC', 'Monthly gross', 'Employee PF', 'Employee ESI', 'PT', 'Income tax', 'In-hand'],
      rows: exampleRows.map((e) => e.row),
    },
    howItWorks: [
      'If you only know your CTC, Basic is assumed at 50% of fixed pay (the Labour Codes "wages" floor), HRA at 50% of Basic in the 8 HRA cities and 40% elsewhere, and special allowance is the balancing figure. You can enter your real offer-letter split instead.',
      `Employer PF (${pct(pf.employer)} of PF wages, capped at ${inr(ceiling)} a month unless your employer pays on actual Basic) and a gratuity provision are part of CTC but never reach your bank account.`,
      `Your own PF (${pct(pf.employee)}), ESI (${pct(esi.employee)}, only if monthly gross is up to ${inr(esi.wageLimitMonthly)}) and your state's professional tax are deducted every month.`,
      `Income tax is worked out under both regimes for Tax Year 2026-27 and the lower one is used. The new regime has a ${inr(OC.val(R, 'newRegime.stdDeduction'))} standard deduction and no tax up to ${inr(rebate.incomeLimit)} of taxable income (rebate under s.156, earlier s.87A); the old regime allows HRA, 80C (now s.123), 80D and similar deductions.`,
      'Monthly in-hand = monthly gross − your PF − ESI − professional tax − one-twelfth of the year\'s income tax on fixed pay.',
    ],
    example: {
      intro: `An annual CTC of ${inr(sample.annualCTC)} for a job in ${OC.cityByCode(sample.city)!.name} (an HRA ${pct(hraR.metroPct)} city), no variable pay, no other deductions.`,
      rows: [
        { label: 'Basic (assumed 50% of fixed)', value: `${inr(s.basic / 12)} a month` },
        { label: 'HRA', value: `${inr(s.hra / 12)} a month` },
        { label: 'Special allowance', value: `${inr(s.special / 12)} a month` },
        { label: 'Employer PF + gratuity (in CTC, not paid out)', value: `${inr((s.employerPf + s.gratuity) / 12)} a month` },
        { label: 'Your PF', value: `${inr(r.steady.employee.pf / 12)} a month` },
        { label: 'Professional tax', value: `${inr(r.steady.employee.pt)} a year` },
        { label: 'Income tax, old regime', value: `${inr(r.steady.tax.old.total)} a year` },
        { label: 'Income tax, new regime', value: `${inr(r.steady.tax.new.total)} a year` },
      ],
      result: `Monthly in-hand: about ${inr(r.monthlyInHand)}, under the ${regimeName(best)} regime.`,
    },
    eligibility: [
      `PF is deducted when the employer is EPF-covered (${PAYROLL_THRESHOLDS.PF_MIN_EMPLOYEES} or more employees).`,
      `ESI is deducted only when monthly gross is up to ${inr(esi.wageLimitMonthly)} and the establishment has ${PAYROLL_THRESHOLDS.ESI_MIN_EMPLOYEES} or more employees.`,
      'Professional tax depends on the state of your job. Delhi, Haryana, Uttar Pradesh, Rajasthan and Chandigarh do not levy it.',
    ],
    faqs: [
      {
        question: 'What is the difference between CTC and in-hand salary?',
        answer:
          'CTC is the total yearly cost to the employer, including employer PF, a gratuity provision, insurance and target variable pay. In-hand salary is what reaches your bank account after your own PF, ESI, professional tax and income tax are deducted from gross pay.',
      },
      {
        question: 'What does 21000 CTC mean and what is the in-hand salary?',
        answer: `A CTC of ${inr(21000)} a month (${inr(21000 * 12)} a year) is the employer's total cost, not your salary. With the calculator's assumed structure in ${OC.cityByCode(sample.city)!.name}, monthly in-hand is about ${inr(ex21.x.monthlyInHand)}.`,
      },
      {
        question: 'What is the in-hand salary for 25000 CTC per month?',
        answer: `About ${inr(ex25.x.monthlyInHand)} a month in ${OC.cityByCode(sample.city)!.name}, Tax Year 2026-27, with no income tax at this level. Annual CTC is ${inr(25000 * 12)}.`,
      },
      {
        question: 'Why is Basic set at 50% of CTC?',
        answer:
          'Under the Labour Codes, allowances above 50% of total pay are added back to "wages" for PF and gratuity. Most employers now keep Basic + DA at 50% or more, so the calculator assumes that when you only know your CTC.',
      },
      {
        question: 'How much PF is deducted from my salary?',
        answer: `You contribute ${pct(pf.employee)} of PF wages. The employer adds another ${pct(pf.employer)}, of which ${pct(pf.eps)} goes to the pension scheme (EPS). By default both are on wages up to ${inr(ceiling)} a month, the ceiling from 17 September 2026.`,
      },
      {
        question: 'When is ESI deducted?',
        answer: `When your monthly gross is up to ${inr(esi.wageLimitMonthly)}. You pay ${pct(esi.employee)} and the employer pays ${pct(esi.employer)} of gross wages.`,
      },
      {
        question: 'Which tax regime does the calculator use?',
        answer: `Both. It works out Tax Year 2026-27 tax under the old and new regimes and shows the lower one, plus how much in deductions the old regime would need to win. The new regime's standard deduction is ${inr(OC.val(R, 'newRegime.stdDeduction'))}; the old regime's is ${inr(OC.val(R, 'oldRegime.stdDeduction'))}.`,
      },
    ],
    relatedSlugs: [
      'ctc-vs-in-hand-salary-where-your-money-actually-goes',
      'how-the-labour-codes-change-your-employees-take-home-pay',
      'the-50-wages-rule-how-the-code-on-wages-rewrites-your-salary-structure',
      'pf-calculator-how-much-epf-will-you-retire-with',
    ],
    relatedTools: [PF_CALCULATOR_LINK],
    assessment: ASSESSMENT_TYPES.STATUTORY_HEALTH,
  }
}

// ---------------------------------------------------------------------------
// PF, ESI & PT
// ---------------------------------------------------------------------------

function pfEsiPtGuide(): CalculatorGuideContent {
  const sample = { state: 'Karnataka', employeeCount: 25, monthlyBasicDA: 12000, monthlyGross: 20000 }
  const r = calculatePayrollStatutory(sample)
  const noPtStates = statesWithoutPT()

  return {
    howItWorks: [
      `PF wage = Basic + DA, capped at ${inr(EPF_CONSTANTS.WAGE_CEILING)} unless employer and employee opt to contribute on actual wages.`,
      `Employee PF = ${pct(EPF_CONSTANTS.EMPLOYEE_RATE)} of PF wage. Employer PF = ${pct(EPF_CONSTANTS.EMPLOYER_RATE)}, split into EPS (${pct(EPF_CONSTANTS.EPS_RATE)} of capped wage) and EPF (the balance), plus EDLI at ${pct(EPF_CONSTANTS.EDLI_RATE)} and admin charges at ${pct(PAYROLL_THRESHOLDS.PF_ADMIN_RATE)}.`,
      `ESI applies when monthly gross is up to ${inr(ESI_CONSTANTS.GROSS_CEILING)}: employee ${pct(ESI_CONSTANTS.EMPLOYEE_RATE)}, employer ${pct(ESI_CONSTANTS.EMPLOYER_RATE)} of gross.`,
      'Professional Tax is taken from the state slab for the monthly gross.',
    ],
    example: {
      intro: `An employer in ${sample.state} with ${sample.employeeCount} employees; one employee earns Basic + DA of ${inr(sample.monthlyBasicDA)} and a gross of ${inr(sample.monthlyGross)} a month.`,
      rows: [
        { label: 'Employee PF', value: inr(r.pf.employee) },
        { label: 'Employer PF (EPS + EPF + EDLI + admin)', value: inr(r.pf.employerTotal) },
        { label: 'Employee ESI', value: inr(r.esi.employee) },
        { label: 'Employer ESI', value: inr(r.esi.employer) },
        { label: 'Professional Tax', value: inr(r.pt.monthly) },
      ],
      result: `Employee deductions: ${inr(r.totals.employeeDeductions)} a month. Employer statutory cost: ${inr(r.totals.employerCost)} a month.`,
    },
    eligibility: [
      `EPF is mandatory for establishments with ${PAYROLL_THRESHOLDS.PF_MIN_EMPLOYEES} or more employees; smaller employers can register voluntarily.`,
      `ESI covers establishments with ${PAYROLL_THRESHOLDS.ESI_MIN_EMPLOYEES} or more employees in ESIC-notified areas, for employees earning up to ${inr(ESI_CONSTANTS.GROSS_CEILING)} a month.`,
      `Professional Tax is a state levy. It is not levied on salaries in: ${noPtStates.join(', ')}.`,
    ],
    faqs: [
      {
        question: 'When does PF become mandatory for an employer?',
        answer: `When the establishment has ${PAYROLL_THRESHOLDS.PF_MIN_EMPLOYEES} or more employees. Below that, registration is voluntary.`,
      },
      {
        question: 'When does ESI apply?',
        answer: `ESI applies to establishments with ${PAYROLL_THRESHOLDS.ESI_MIN_EMPLOYEES} or more employees in ESIC-notified areas, and covers employees whose monthly gross is up to ${inr(ESI_CONSTANTS.GROSS_CEILING)}.`,
      },
      {
        question: 'What are the PF and ESI contribution rates?',
        answer: `PF: employee ${pct(EPF_CONSTANTS.EMPLOYEE_RATE)} and employer ${pct(EPF_CONSTANTS.EMPLOYER_RATE)} of PF wage. ESI: employee ${pct(ESI_CONSTANTS.EMPLOYEE_RATE)} and employer ${pct(ESI_CONSTANTS.EMPLOYER_RATE)} of gross wages.`,
      },
      {
        question: 'Is PF calculated on the full basic salary?',
        answer: `By default PF is calculated on Basic + DA up to ${inr(EPF_CONSTANTS.WAGE_CEILING)} a month. Contributing on actual Basic + DA above that is optional.`,
      },
      {
        question: 'When are PF and ESI contributions due?',
        answer: 'Both are due by the 15th of the following month.',
      },
    ],
    relatedSlugs: [
      'pf-esi-applicability-employer-guide',
      'epf-vs-esic-what-each-one-actually-covers',
      'professional-tax-state-wise-guide',
      'pf-calculator-how-much-epf-will-you-retire-with',
    ],
    assessment: ASSESSMENT_TYPES.STATUTORY_HEALTH,
  }
}

// ---------------------------------------------------------------------------
// GST
// ---------------------------------------------------------------------------

const crore = (n: number) => `${formatCurrency(n / 10_000_000)} crore`
const GST_RELATED_SLUGS = [
  'gst-registration-thresholds-for-small-businesses',
  'crossing-rs-1-5-cr-rs-5-cr-rs-40-cr-turnover-what-triggers-what',
]
const GST_TOOLS = {
  rate: { href: '/calculator/gst', label: 'GST calculator', description: 'Add or remove GST at GST 2.0 rates, with the CGST / SGST or IGST split.' },
  registration: { href: '/calculator/gst-registration', label: 'GST registration and composition checker', description: 'Registration threshold for your state, composition, e-invoice and GSTR-9 applicability.' },
  lateFee: { href: '/calculator/gst-late-fee', label: 'GST late fee and interest calculator', description: 'Late fee and 18% interest across several returns, with the 3-year time-bar check.' },
}

function gstRateGuide(): CalculatorGuideContent {
  const ex = calculateGst({ amount: 10000, rate: 18, mode: 'exclusive', supply: 'intra' })
  const inc = calculateGst({ amount: 11800, rate: 18, mode: 'inclusive', supply: 'inter' })
  return {
    howItWorks: [
      'GST exclusive: GST = taxable value × rate ÷ 100; the invoice total is taxable value + GST.',
      'GST inclusive: taxable value = amount ÷ (1 + rate ÷ 100); GST is the difference.',
      'Within one state (intra-state) the tax is split equally into CGST and SGST / UTGST. Between states (inter-state) the whole amount is IGST.',
      `Rates after GST 2.0 (from 22 September 2025): ${GST_RATES.map((r) => `${r}%`).join(', ')}. Most goods and services are now at 5% or 18%; 40% applies to sin and luxury goods.`,
    ],
    example: {
      intro: 'A supplier in Maharashtra bills a Maharashtra buyer ₹10,000 plus GST at 18%.',
      rows: [
        { label: 'Taxable value', value: inr(ex.taxableValue) },
        { label: 'CGST (9%)', value: inr(ex.cgst) },
        { label: 'SGST (9%)', value: inr(ex.sgst) },
        { label: 'Invoice total', value: inr(ex.grossAmount) },
      ],
      result: `Billed to a buyer in another state instead, ${inr(inc.grossAmount)} inclusive of 18% GST is ${inr(inc.taxableValue)} + ${inr(inc.igst)} IGST.`,
    },
    eligibility: [
      'Only a GST-registered supplier may charge GST on an invoice.',
      'Composition dealers cannot collect GST from customers; they issue a bill of supply and pay tax on turnover.',
      'This calculator does not look up rates by HSN / SAC code: check the rate for your item on the CBIC rate schedule.',
    ],
    faqs: [
      {
        question: 'What are the GST rates after GST 2.0?',
        answer: `From 22 September 2025 the main slabs are 5% and 18%, with 40% for sin and luxury goods and 0% for exempt items. Special rates of ${GST_RATES.filter((r) => r > 0 && r < 5).join('% and ')}% remain for precious metals and stones.`,
      },
      {
        question: 'How do I remove GST from an inclusive price?',
        answer: 'Divide the price by (1 + rate ÷ 100). For 18%, divide by 1.18: ₹11,800 ÷ 1.18 = ₹10,000 taxable value and ₹1,800 GST.',
      },
      {
        question: 'When is CGST + SGST charged and when is IGST charged?',
        answer: 'CGST + SGST when the supplier and the place of supply are in the same state; IGST when they are in different states, and on imports and exports.',
      },
    ],
    relatedSlugs: GST_RELATED_SLUGS,
    relatedTools: [GST_TOOLS.registration, GST_TOOLS.lateFee],
    assessment: ASSESSMENT_TYPES.GST_COMPLIANCE,
  }
}

function gstRegistrationGuide(): CalculatorGuideContent {
  const sample = checkRegistration({ state: 'Karnataka', supplyType: 'goods', turnover: 6_000_000, triggers: [] })
  return {
    howItWorks: [
      'Aggregate turnover is the all-India value of taxable, exempt, export and inter-state supplies of all branches on the same PAN, excluding GST itself.',
      `Registration is required once aggregate turnover exceeds ${lakh(REGISTRATION_THRESHOLDS.goodsStandard)} for businesses supplying only goods, or ${lakh(REGISTRATION_THRESHOLDS.servicesStandard)} for services or mixed supplies.`,
      `Lower limits: ${lakh(REGISTRATION_THRESHOLDS.goodsReduced)} for goods in ${TWENTY_LAKH_GOODS_STATES.join(', ')}; ${lakh(REGISTRATION_THRESHOLDS.specialCategory)} for goods and services in ${TEN_LAKH_STATES.join(', ')}.`,
      'Some businesses must register whatever their turnover (Section 24), e.g. inter-state suppliers of goods, sellers on e-commerce marketplaces and casual taxable persons.',
    ],
    example: {
      intro: `A trader in Karnataka that sells only goods, with aggregate turnover of ${lakh(6_000_000)}.`,
      rows: [
        { label: 'Registration threshold', value: lakh(sample.threshold) },
        { label: 'Registration required?', value: sample.registrationRequired ? 'Yes' : 'No' },
        { label: 'Composition eligible?', value: sample.composition.eligible ? `Yes (limit ${crore(sample.composition.limit)})` : 'No' },
        { label: 'E-invoicing mandatory?', value: sample.eInvoiceMandatory ? 'Yes' : 'No' },
      ],
      result: 'The trader must register within 30 days of crossing the threshold, and can choose the composition scheme.',
    },
    eligibility: [
      `Composition (goods, manufacturers, restaurants): turnover up to ${crore(COMPOSITION_LIMITS.goodsStandard)}, or ${lakh(COMPOSITION_LIMITS.goodsReduced)} in ${COMPOSITION_75_LAKH_STATES.join(', ')}. No inter-state outward supplies, no sales through TCS-collecting e-commerce operators, no ITC.`,
      `Composition for services (Section 10(2A)): turnover up to ${lakh(COMPOSITION_LIMITS.services)}, tax at ${COMPOSITION_LIMITS.servicesRatePercent}%.`,
      `E-invoicing: mandatory when aggregate turnover exceeded ${crore(E_INVOICE.mandatoryAboveAato)} in any year; invoices must reach the IRP within 30 days from ${crore(E_INVOICE.thirtyDayLimitFromAato)}.`,
      `Annual return: GSTR-9 is optional up to ${crore(ANNUAL_RETURN.gstr9ExemptUpTo)}; GSTR-9C is required above ${crore(ANNUAL_RETURN.gstr9cAbove)}.`,
    ],
    faqs: [
      {
        question: 'What is the GST registration limit in 2026?',
        answer: `${lakh(REGISTRATION_THRESHOLDS.goodsStandard)} for businesses supplying only goods and ${lakh(REGISTRATION_THRESHOLDS.servicesStandard)} for services in most states. ${TEN_LAKH_STATES.join(', ')} have a ${lakh(REGISTRATION_THRESHOLDS.specialCategory)} limit, and ${TWENTY_LAKH_GOODS_STATES.join(', ')} keep ${lakh(REGISTRATION_THRESHOLDS.goodsReduced)} for goods.`,
      },
      {
        question: 'Do I need GST registration to sell on Amazon or Flipkart?',
        answer: 'Sellers of goods through e-commerce operators that collect TCS must register whatever their turnover. The 57th GST Council recommended a simplified registration route for small e-commerce sellers, but it has not been notified yet.',
      },
      {
        question: 'Does turnover include exempt supplies?',
        answer: 'Yes. Aggregate turnover includes exempt, nil-rated and export supplies, and is counted across all branches with the same PAN.',
      },
    ],
    relatedSlugs: GST_RELATED_SLUGS,
    relatedTools: [GST_TOOLS.lateFee, GST_TOOLS.rate],
    assessment: ASSESSMENT_TYPES.GST_COMPLIANCE,
  }
}

function gstLateFeeGuide(): CalculatorGuideContent {
  const sample = calculateLateReturn(
    { returnType: 'GSTR-3B', dueDate: '2026-10-20', filingDate: '2026-11-19', nilReturn: false, priorYearTurnover: 10_000_000, cashTaxPaidLate: 200_000 },
    '2026-12-13'
  )
  const [small, mid, large] = LATE_FEE.monthlyCaps
  return {
    howItWorks: [
      `Late fee (Section 47) = ${inr(LATE_FEE.perDay)} per day of delay (${inr(LATE_FEE.perDay / 2)} CGST + ${inr(LATE_FEE.perDay / 2)} SGST), or ${inr(LATE_FEE.perDayNil)} per day for a nil return.`,
      `GSTR-3B and GSTR-1 caps by previous-year turnover: ${inr(small.cap)} up to ${crore(small.upTo)}, ${inr(mid.cap)} up to ${crore(mid.upTo)}, ${inr(large.cap)} above that; ${inr(LATE_FEE.nilCap)} for nil returns. GSTR-4 is capped at ${inr(LATE_FEE.gstr4Cap)}.`,
      `GSTR-9: ${LATE_FEE.gstr9.map((b) => `${inr(b.perDay)}/day capped at ${b.capPercentOfTurnover}% of state turnover${Number.isFinite(b.upTo) ? ` (up to ${crore(b.upTo)})` : ' (above that)'}`).join('; ')}.`,
      `Interest (Section 50(1)) = ${INTEREST_RATE_PERCENT}% a year on the tax paid in cash late, for each day of delay. Interest has no cap.`,
      `A return cannot be filed more than ${TIME_BAR_YEARS} years after its due date. From 1 April 2027, GSTR-1, GSTR-3B and GSTR-4 close on 30 November after the financial year, or when the annual return is filed, if earlier.`,
    ],
    example: {
      intro: `A business with previous-year turnover of ${crore(10_000_000)} files its September GSTR-3B (due 20 October 2026) on 19 November 2026, paying ${inr(200_000)} of tax in cash.`,
      rows: [
        { label: 'Days late', value: String(sample.daysLate) },
        { label: 'Late fee', value: `${inr(sample.lateFee)} (${inr(sample.lateFeeCgst)} CGST + ${inr(sample.lateFeeSgst)} SGST)` },
        { label: `Interest at ${INTEREST_RATE_PERCENT}%`, value: inr(sample.interest) },
      ],
      result: `Total cost of the delay: ${inr(sample.total)}.`,
    },
    eligibility: [
      'Late fee applies to every registered person who files GSTR-1, GSTR-3B, GSTR-4 or GSTR-9 after the due date, including nil returns.',
      'Interest applies only to tax paid in cash after the due date, not to ITC set-off.',
      'From 1 April 2027, the CGST (Amendment) Act, 2026 removes the CGST late fee on a GSTR-3B filed by the last day of its due month, if previous-year turnover was up to ₹5 crore. It does not cover GSTR-1, GSTR-4 or GSTR-9, and the SGST half needs each State to make the same change. The calculator shows the full fee unless you switch the relief on.',
    ],
    faqs: [
      {
        question: 'What is the late fee for GSTR-3B?',
        answer: `${inr(LATE_FEE.perDay)} per day (${inr(LATE_FEE.perDayNil)} for nil returns), capped at ${inr(small.cap)}, ${inr(mid.cap)} or ${inr(large.cap)} depending on your previous-year turnover (${inr(LATE_FEE.nilCap)} for nil returns).`,
      },
      {
        question: 'How is GST interest calculated?',
        answer: `${INTEREST_RATE_PERCENT}% a year, simple, on the tax paid in cash after the due date, from the day after the due date to the date of payment.`,
      },
      {
        question: 'Can I still file a GST return from three years ago?',
        answer: `No. Since the July 2025 tax period, the portal does not accept a return more than ${TIME_BAR_YEARS} years after its due date. From 1 April 2027 the limit for GSTR-1, GSTR-3B and GSTR-4 is shorter: 30 November after the financial year. On our reading, any of these still pending for periods up to March 2026 must be filed by 31 March 2027. The tax can still be demanded through assessment.`,
      },
      {
        question: 'Has the GSTR-3B late fee been waived?',
        answer: 'For short delays, from 1 April 2027. The CGST (Amendment) Act, 2026 removes the CGST late fee when previous-year turnover was up to ₹5 crore and the return is filed by the last day of its due month. Until then the normal late fee applies. Interest is not waived.',
      },
    ],
    relatedSlugs: GST_RELATED_SLUGS,
    relatedTools: [GST_TOOLS.registration, GST_TOOLS.rate],
    assessment: ASSESSMENT_TYPES.GST_COMPLIANCE,
  }
}

export type CalculatorGuideId = 'gratuity' | 'ctc' | 'pf-esi-pt' | 'gst' | 'gst-registration' | 'gst-late-fee'

export function getCalculatorGuide(id: CalculatorGuideId): CalculatorGuideContent {
  switch (id) {
    case 'gratuity':
      return gratuityGuide()
    case 'ctc':
      return ctcGuide()
    case 'pf-esi-pt':
      return pfEsiPtGuide()
    case 'gst':
      return gstRateGuide()
    case 'gst-registration':
      return gstRegistrationGuide()
    case 'gst-late-fee':
      return gstLateFeeGuide()
  }
}

/** Related posts for the penalty calculator (which already has its own FAQ). */
export const PENALTY_CALCULATOR_RELATED_SLUGS = [
  'every-labour-law-penalty-in-one-table',
  'rs-250-crore-how-dpdp-penalties-are-actually-calculated',
  'esic-inspections-damages-and-interest',
]
