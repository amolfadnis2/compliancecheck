/**
 * One job offer → in-hand pay and tax under both regimes.
 *
 * Two 12-month views:
 *   - Year 1:       the 12 months from the joining date, with one-time items
 *                   (joining bonus, relocation, notice buyout) and the PF
 *                   ceiling in force each month.
 *   - Steady state: the 12 months after that, no one-time items.
 * Each view is taxed as one tax year under this rule set (labelled in the UI).
 *
 * Buckets, suggestions and multi-offer comparison build on this (Phase 3).
 */

import { val, type RuleSet } from './rules'
import { paise, sum } from './money'
import { computeTax, regimeBreakEven, type Regime, type TaxBreakdown } from './tax'
import { cityByCode, type CityCode } from './cities'
import {
  carPerquisite,
  ceilingOn,
  daysInMonth,
  deemedWages,
  esiForMonth,
  giftPerquisite,
  gratuityPerYear,
  hraExemption,
  mealTaxable,
  pfForMonth,
  ptForMonth,
  ptStatus,
  type CarType,
  type EmploymentType,
  type Gender,
  type PfBasis,
} from './payroll'

// ---------------------------------------------------------------------------
// Inputs
// ---------------------------------------------------------------------------

/** All money amounts are annual rupees unless the name says Monthly. */
export interface OfferInput {
  label: string
  city: CityCode
  /** State code for professional tax when city is 'other' (e.g. 'KA'). */
  otherState?: string
  /** yyyy-mm-dd */
  joiningDate: string
  employmentType: EmploymentType
  /** 'ctc_only' fills basic/HRA/special from `ctc` with labelled assumptions. */
  mode: 'detailed' | 'ctc_only'
  ctc?: number

  basic: number
  da: number
  hra: number
  special: number
  lta: number
  /** Children education allowance received (part of fixed pay). */
  cea: number
  mealCardMonthly: number
  phoneReimbursement: number
  car: { type: CarType; driver: boolean; leaseAnnual: number }
  pfBasis: PfBasis
  /** "Never been a PF member AND wage above the ceiling at joining". */
  pfOptOut: boolean
  /** Employer NPS as a share of basic + DA (0.1 = 10%). */
  employerNpsPct: number
  gratuityInCtc: boolean
  insuranceValue: number

  variable: { targetPct: number; expectedPayoutPct: number; payoutMonth: number }
  joiningBonus: { amount: number; clawbackMonths: number }
  retentionBonus: { amount: number; date: string | null }
  equity: { grantValue: number; vestingPct: number[]; haircutPct: number }
  relocation: number
  noticeBuyout: number
  giftsAnnual: number
  interestFreeLoan: number
}

/** Inputs about the person, shared by every offer. */
export interface SharedInput {
  gender: Gender
  ageBand: 'below60' | '60to80' | '80plus'
  monthlyRent: number
  /** Where the rented house is; defaults to each offer's city. */
  rentCity?: CityCode
  sec80cOther: number
  healthInsuranceSelf: number
  healthInsuranceParents: number
  parentsSenior: boolean
  homeLoanInterest: number
  ownNps: number
  educationLoanInterest: number
  savingsInterest: number
  childrenForCea: number
  ltaExemptClaim: number
  previousEmployer: { salary: number; tds: number }
  /** Meal card taxable in the new regime (default ON — the exemption is disputed). */
  mealConservative: boolean
}

export const EMPTY_SHARED: SharedInput = {
  gender: 'male',
  ageBand: 'below60',
  monthlyRent: 0,
  sec80cOther: 0,
  healthInsuranceSelf: 0,
  healthInsuranceParents: 0,
  parentsSenior: false,
  homeLoanInterest: 0,
  ownNps: 0,
  educationLoanInterest: 0,
  savingsInterest: 0,
  childrenForCea: 0,
  ltaExemptClaim: 0,
  previousEmployer: { salary: 0, tds: 0 },
  mealConservative: true,
}

export const EMPTY_OFFER: OfferInput = {
  label: 'Offer',
  city: 'pune',
  joiningDate: '2026-04-01',
  employmentType: 'permanent',
  mode: 'detailed',
  basic: 0,
  da: 0,
  hra: 0,
  special: 0,
  lta: 0,
  cea: 0,
  mealCardMonthly: 0,
  phoneReimbursement: 0,
  car: { type: 'none', driver: false, leaseAnnual: 0 },
  pfBasis: 'ceiling',
  pfOptOut: false,
  employerNpsPct: 0,
  gratuityInCtc: true,
  insuranceValue: 0,
  variable: { targetPct: 0, expectedPayoutPct: 1, payoutMonth: 6 },
  joiningBonus: { amount: 0, clawbackMonths: 0 },
  retentionBonus: { amount: 0, date: null },
  equity: { grantValue: 0, vestingPct: [], haircutPct: 0.5 },
  relocation: 0,
  noticeBuyout: 0,
  giftsAnnual: 0,
  interestFreeLoan: 0,
}

// ---------------------------------------------------------------------------
// "I only know my CTC" — assumed structure
// ---------------------------------------------------------------------------

export interface Structure {
  basic: number
  da: number
  hra: number
  special: number
  employerPf: number
  gratuity: number
  /** Fixed CTC (CTC excluding target variable pay). */
  fixedCtc: number
  /** Component names that are assumptions, not from the offer letter. */
  assumed: string[]
}

function stateOf(offer: OfferInput): string {
  return offer.city === 'other' ? offer.otherState ?? '' : cityByCode(offer.city)?.state ?? ''
}

function isHraMetro(city: string, r: RuleSet): boolean {
  return val(r, 'oldRegime.hra').metroCities.includes(city)
}

/**
 * CTC-only defaults (all labelled ASSUMED): fixed = CTC / (1 + variable %);
 * basic 50% of fixed; HRA 50% of basic (40% outside the 8 cities);
 * employer PF 12% of basic capped at the ceiling on the joining date;
 * gratuity 4.81% of basic; the rest is special allowance.
 */
export function ctcOnlyStructure(offer: OfferInput, r: RuleSet): Structure {
  const ctc = offer.ctc ?? 0
  const fixed = paise(ctc / (1 + offer.variable.targetPct))
  const basic = paise(fixed * 0.5)
  const h = val(r, 'oldRegime.hra')
  const hra = paise(basic * (isHraMetro(offer.city, r) ? h.metroPct : h.otherPct))
  const ceiling = ceilingOn(offer.joiningDate, r)
  const employerPf = offer.pfOptOut ? 0 : Math.round(Math.min(basic / 12, ceiling) * val(r, 'pf.rates').employer) * 12
  const gratuity = offer.gratuityInCtc ? paise(basic * val(r, 'gratuity').ctcProvisionPct) : 0
  const special = Math.max(0, paise(fixed - basic - hra - employerPf - gratuity))
  return { basic, da: 0, hra, special, employerPf, gratuity, fixedCtc: fixed, assumed: ['basic', 'hra', 'special', 'employerPf', 'gratuity'] }
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

export interface PeriodResult {
  label: 'year1' | 'steady'
  /** First month of the window, yyyy-mm. */
  startMonth: string
  monthsWorked: number
  income: {
    fixedCash: number
    variableExpected: number
    oneTime: number
    mealCard: number
    reimbursements: number
  }
  employee: { pf: number; esi: number; pt: number }
  employer: { pf: number; eps: number; esi: number; nps: number; gratuityAccrued: number; insurance: number; carLease: number }
  perquisites: { car: number; gifts: number; retirementExcess: number }
  oldDeductions: Record<string, number>
  tax: Record<Regime, TaxBreakdown>
  /** Tax on fixed pay only (drives the monthly in-hand figure). */
  fixedOnlyTax: Record<Regime, TaxBreakdown>
  bestRegime: Regime
  /** Cash credited to the bank: cash pay minus PF, ESI, PT and tax. */
  inHand: Record<Regime, number>
  /** Average monthly gross on the payslip (fixed pay; LTA is paid on claim, so excluded). */
  monthlyGross: number
  /** Average monthly bank credit on fixed pay: gross − PF − ESI − PT − TDS on fixed pay. */
  monthlyInHand: Record<Regime, number>
  effectiveTaxRate: number
}

export interface Warning {
  code: string
  message: string
}

export interface OfferResult {
  label: string
  structure: Structure
  stateCode: string
  ptStatus: 'verified' | 'disputed' | 'unverified'
  /** Monthly wages used for PF and gratuity (after the 50% rule). */
  pfWageMonthly: number
  labourCodeUplift: boolean
  year1: PeriodResult
  steady: PeriodResult
  /** Normal month's bank credit, steady state, regime chosen for that year. */
  monthlyInHand: number
  gratuity: { perYear: number; payableAfterYears: number }
  /** Old regime wins only if deductions beyond its std. deduction exceed this. */
  breakEven: number
  warnings: Warning[]
}

// ---------------------------------------------------------------------------
// Engine
// ---------------------------------------------------------------------------

interface MonthSlot {
  y: number
  m: number
  /** Share of the month on the payroll (part month when joining mid-month). */
  share: number
}

function windowMonths(startY: number, startM: number, firstShare: number): MonthSlot[] {
  const out: MonthSlot[] = []
  for (let i = 0; i < 12; i++) {
    const idx = startM - 1 + i
    out.push({ y: startY + Math.floor(idx / 12), m: (idx % 12) + 1, share: i === 0 ? firstShare : 1 })
  }
  return out
}

const ym = (s: MonthSlot) => `${s.y}-${String(s.m).padStart(2, '0')}`

function computePeriod(
  label: 'year1' | 'steady',
  slots: MonthSlot[],
  offer: OfferInput,
  s: Structure,
  shared: SharedInput,
  pfWageMonthly: number,
  stateCode: string,
  r: RuleSet
): PeriodResult {
  const mw = slots.reduce((a, x) => a + x.share, 0)
  const frac = mw / 12
  const basicDa = s.basic + s.da
  const monthlyFixed = (s.basic + s.da + s.hra + s.special + offer.cea) / 12

  // Month-by-month PF, ESI, PT.
  let pf = 0, employerPf = 0, eps = 0, esi = 0, esiEr = 0, pt = 0
  for (const slot of slots) {
    const gross = monthlyFixed * slot.share
    if (!offer.pfOptOut) {
      const p = pfForMonth(slot.y, slot.m, pfWageMonthly * slot.share, offer.pfBasis, r)
      pf += p.employee
      employerPf += p.employer
      eps += p.eps
    }
    const e = esiForMonth(gross, r)
    esi += e.employee
    esiEr += e.employer
    pt += ptForMonth(stateCode, gross, shared.gender, slot.m, r)
  }
  pt = Math.min(pt, val(r, 'pt.annualCap'))

  const fixedCash = paise(monthlyFixed * 12 * frac + offer.lta * frac)
  const variableExpected = paise(s.fixedCtc * offer.variable.targetPct * offer.variable.expectedPayoutPct * frac)
  const firstMonth = ym(slots[0])
  const lastMonth = ym(slots[slots.length - 1])
  const rb = offer.retentionBonus
  const retention = rb.amount > 0 && rb.date && rb.date.slice(0, 7) >= firstMonth && rb.date.slice(0, 7) <= lastMonth ? rb.amount : 0
  const oneTime = sum([label === 'year1' ? offer.joiningBonus.amount + offer.relocation + offer.noticeBuyout : 0, retention])
  const mealCard = paise(offer.mealCardMonthly * mw)
  const reimbursements = paise(offer.phoneReimbursement * frac)

  // Employer retirement contributions: above Rs 7.5 lakh is a perquisite.
  const nps = paise(offer.employerNpsPct * basicDa * frac)
  const retirementExcess = Math.max(0, paise(employerPf + nps - val(r, 'tax.employerRetirementCap')))
  const car = carPerquisite(offer.car.type, offer.car.driver, mw, r)
  const gifts = giftPerquisite(offer.giftsAnnual * frac, r)

  const salaryBase = fixedCash + variableExpected + oneTime + car + gifts + retirementExcess + nps
  const fixedBase = fixedCash + car + gifts + retirementExcess + nps

  // Old-regime exemptions and deductions.
  const rentCity = shared.rentCity ?? offer.city
  const hraEx = shared.monthlyRent > 0 ? hraExemption({ basicDa: basicDa * frac, hraReceived: s.hra * frac, rentPaid: shared.monthlyRent * mw, city: rentCity }, r) : 0
  const cea = val(r, 'oldRegime.childrenEducation')
  const ceaEx = Math.min(offer.cea * frac, cea.perChildMonthly * Math.min(shared.childrenForCea, cea.maxChildren) * mw)
  const d80d = val(r, 'oldRegime.sec80d')
  const senior = shared.ageBand !== 'below60'
  const old = {
    standard: val(r, 'oldRegime.stdDeduction'),
    hra: hraEx,
    lta: Math.min(shared.ltaExemptClaim, offer.lta * frac),
    childrenEducation: paise(ceaEx),
    professionalTax: pt,
    sec80c: Math.min(val(r, 'oldRegime.sec80c'), pf + shared.sec80cOther),
    sec80ccd1b: Math.min(val(r, 'oldRegime.sec80ccd1b'), shared.ownNps),
    sec80d:
      Math.min(shared.healthInsuranceSelf, senior ? d80d.selfSenior : d80d.self) +
      Math.min(shared.healthInsuranceParents, shared.parentsSenior ? d80d.parentsSenior : d80d.parents),
    homeLoanInterest: Math.min(val(r, 'oldRegime.homeLoanInterest'), shared.homeLoanInterest),
    educationLoanInterest: shared.educationLoanInterest,
    savingsInterest: Math.min(val(r, 'oldRegime.sec80tta'), shared.savingsInterest),
    employerNps: Math.min(nps, paise(val(r, 'oldRegime.employerNpsPct') * basicDa * frac)),
  }
  const oldTotal = sum(Object.values(old))
  const newDeductions = val(r, 'newRegime.stdDeduction') + Math.min(nps, paise(val(r, 'newRegime.employerNpsPct') * basicDa * frac))

  const mealOld = mealTaxable(offer.mealCardMonthly, mw, 'old', shared.mealConservative, r)
  const mealNew = mealTaxable(offer.mealCardMonthly, mw, 'new', shared.mealConservative, r)
  const other = shared.savingsInterest

  const tax = {
    old: computeTax(salaryBase + mealOld + other - oldTotal, 'old', r),
    new: computeTax(salaryBase + mealNew + other - newDeductions, 'new', r),
  }
  const fixedOnlyTax = {
    old: computeTax(fixedBase + mealOld + other - oldTotal, 'old', r),
    new: computeTax(fixedBase + mealNew + other - newDeductions, 'new', r),
  }
  const bestRegime: Regime = tax.old.total < tax.new.total ? 'old' : 'new'
  const cashIn = fixedCash + variableExpected + oneTime
  const inHand = {
    old: paise(cashIn - pf - esi - pt - tax.old.total),
    new: paise(cashIn - pf - esi - pt - tax.new.total),
  }
  const ltaPart = offer.lta * frac
  const monthlyGross = paise((fixedCash - ltaPart) / mw)
  const monthly = (g: Regime) => paise((fixedCash - ltaPart - pf - esi - pt - fixedOnlyTax[g].total) / mw)
  const grossIncome = salaryBase + mealCard
  const gr = gratuityPerYear(pfWageMonthly, offer.employmentType, r)

  return {
    label,
    startMonth: firstMonth,
    monthsWorked: paise(mw),
    income: { fixedCash, variableExpected, oneTime, mealCard, reimbursements },
    employee: { pf, esi, pt },
    employer: {
      pf: employerPf,
      eps,
      esi: esiEr,
      nps,
      gratuityAccrued: paise(gr.perYear * frac),
      insurance: paise(offer.insuranceValue * frac),
      carLease: paise(offer.car.leaseAnnual * frac),
    },
    perquisites: { car, gifts, retirementExcess },
    oldDeductions: old,
    tax,
    fixedOnlyTax,
    bestRegime,
    inHand,
    monthlyGross,
    monthlyInHand: { old: monthly('old'), new: monthly('new') },
    effectiveTaxRate: grossIncome > 0 ? tax[bestRegime].total / grossIncome : 0,
  }
}

/** Compute one offer. Pure: same inputs + rules → same result. */
export function computeOffer(offer: OfferInput, shared: SharedInput, r: RuleSet): OfferResult {
  const warnings: Warning[] = []
  const s: Structure =
    offer.mode === 'ctc_only'
      ? ctcOnlyStructure(offer, r)
      : {
          basic: offer.basic,
          da: offer.da,
          hra: offer.hra,
          special: offer.special,
          employerPf: 0,
          gratuity: offer.gratuityInCtc ? paise(offer.basic * val(r, 'gratuity').ctcProvisionPct) : 0,
          fixedCtc: 0,
          assumed: [],
        }

  // Labour Codes 50% rule: wages for PF / gratuity.
  const basicDaM = (s.basic + s.da) / 12
  const totalM = (s.basic + s.da + s.hra + s.special + offer.lta + offer.cea) / 12
  const pfWageMonthly = deemedWages(basicDaM, totalM, r)
  const labourCodeUplift = pfWageMonthly > basicDaM + 0.005
  if (labourCodeUplift) {
    warnings.push({
      code: 'LABOUR_CODE_50',
      message: 'Basic + DA is below 50% of total pay, so under the Labour Codes PF and gratuity are worked out on a higher "deemed" wage.',
    })
  }

  // PF opt-out is only allowed for a first-time member above the ceiling.
  const offerCopy = { ...offer }
  if (offer.pfOptOut && pfWageMonthly <= ceilingOn(offer.joiningDate, r)) {
    offerCopy.pfOptOut = false
    warnings.push({ code: 'PF_OPT_OUT_INVALID', message: 'PF opt-out is only allowed if your PF wages are above the ceiling when you join. We have included PF.' })
  }

  const stateCode = stateOf(offer)
  const [jy, jm, jd] = offer.joiningDate.split('-').map(Number)
  const firstShare = (daysInMonth(jy, jm) - jd + 1) / daysInMonth(jy, jm)
  const y1Slots = windowMonths(jy, jm, firstShare)
  const stSlots = windowMonths(jy + 1, jm, 1)

  // Detailed mode: fixed CTC = every fixed component the employer pays.
  if (offer.mode === 'detailed') {
    const pfYear = offerCopy.pfOptOut ? 0 : stSlots.reduce((a, x) => a + pfForMonth(x.y, x.m, pfWageMonthly, offer.pfBasis, r).employer, 0)
    s.employerPf = pfYear
    s.fixedCtc = sum([
      s.basic, s.da, s.hra, s.special, offer.lta, offer.cea, offer.mealCardMonthly * 12, offer.phoneReimbursement,
      offer.car.leaseAnnual, pfYear, offer.employerNpsPct * (s.basic + s.da), s.gratuity, offer.insuranceValue,
    ])
  }

  const year1 = computePeriod('year1', y1Slots, offerCopy, s, shared, pfWageMonthly, stateCode, r)
  const steady = computePeriod('steady', stSlots, offerCopy, s, shared, pfWageMonthly, stateCode, r)

  const monthlyInHand = steady.monthlyInHand[steady.bestRegime]

  if (steady.employee.pf > val(r, 'tax.employeePfInterestThreshold')) {
    warnings.push({ code: 'PF_INTEREST_TAXABLE', message: 'Your own PF is above Rs 2.5 lakh a year: interest on the excess is taxable.' })
  }
  if (steady.perquisites.retirementExcess > 0) {
    warnings.push({ code: 'RETIREMENT_CAP', message: 'Employer PF + NPS is above Rs 7.5 lakh a year: the excess is taxed as salary.' })
  }
  if (offer.interestFreeLoan > val(r, 'perquisites.interestFreeLoan').exemptUpTo) {
    warnings.push({ code: 'LOAN_PERQUISITE', message: 'Interest-free loans above Rs 2 lakh are a taxable perquisite; this estimate does not include it.' })
  }
  const giftLimit = val(r, 'perquisites.gifts').exemptBelow
  if (offer.giftsAnnual >= giftLimit && offer.giftsAnnual < giftLimit * 1.5) {
    warnings.push({ code: 'GIFT_CLIFF', message: 'Gifts/vouchers of Rs 15,000 or more are fully taxable. Keeping them just under the limit saves the tax on all of it.' })
  }
  if (ptStatus(stateCode, r) !== 'verified') {
    warnings.push({ code: 'PT_UNVERIFIED', message: 'Professional tax slabs for this state are not yet checked against the state notification.' })
  }

  const npsNew = Math.min(steady.employer.nps, val(r, 'newRegime.employerNpsPct') * (s.basic + s.da))
  const grossForBreakEven = steady.income.fixedCash + steady.income.variableExpected + steady.perquisites.car + steady.employer.nps

  return {
    label: offer.label,
    structure: s,
    stateCode,
    ptStatus: ptStatus(stateCode, r),
    pfWageMonthly,
    labourCodeUplift,
    year1,
    steady,
    monthlyInHand,
    gratuity: gratuityPerYear(pfWageMonthly, offer.employmentType, r),
    breakEven: regimeBreakEven(grossForBreakEven, r, npsNew),
    warnings,
  }
}
