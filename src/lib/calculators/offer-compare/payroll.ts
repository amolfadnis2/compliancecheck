/**
 * Payroll pieces that sit between gross pay and tax: PF, professional tax,
 * ESI, gratuity, HRA exemption, perquisites and the Labour Codes 50% rule.
 * Pure functions; every number comes from the rule set.
 */

import { val, type PtSlab, type RuleSet } from './rules'
import { paise } from './money'

// ---------------------------------------------------------------------------
// Dates
// ---------------------------------------------------------------------------

/** Days in a month (month is 1-12). */
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

const iso = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`

// ---------------------------------------------------------------------------
// Labour Codes: wages for PF and gratuity
// ---------------------------------------------------------------------------

/**
 * Wages under the Code on Wages: basic + DA, plus any part of the excluded
 * allowances that goes beyond 50% of total pay. Same formula as
 * statutoryWages() in src/lib/calculators/wage-definition.ts, but the 50%
 * comes from the rule set. (Equivalent to max(basic+DA, 50% x total).)
 */
export function deemedWages(basicDa: number, totalRemuneration: number, r: RuleSet): number {
  const floor = val(r, 'labourCode.wageShareFloor')
  const total = Math.max(totalRemuneration, basicDa)
  const addBack = Math.max(0, total - basicDa - floor * total)
  return paise(basicDa + addBack)
}

// ---------------------------------------------------------------------------
// PF
// ---------------------------------------------------------------------------

export type PfBasis = 'ceiling' | 'actual'

export interface PfMonth {
  employee: number
  /** Employer's total 12% (EPF + EPS). */
  employer: number
  /** EPS part of the employer share (pension). */
  eps: number
}

/**
 * Average monthly PF ceiling for a calendar month, weighted by days when the
 * ceiling changes mid-month (Sept 2026: 16/30 at 15,000 and 14/30 at 25,000).
 * Returns [ceiling, share-of-month] pairs.
 */
export function ceilingSegments(year: number, month: number, r: RuleSet): { amount: number; share: number }[] {
  const dim = daysInMonth(year, month)
  const first = iso(year, month, 1)
  const last = iso(year, month, dim)
  const out: { amount: number; share: number }[] = []
  for (const seg of val(r, 'pf.wageCeiling')) {
    const from = seg.from > first ? seg.from : first
    const to = seg.to && seg.to < last ? seg.to : last
    if (from > to) continue
    const days = Number(to.slice(8, 10)) - Number(from.slice(8, 10)) + 1
    out.push({ amount: seg.amount, share: days / dim })
  }
  return out
}

/**
 * PF for one month on `pfWage` (monthly wages for PF, already prorated for a
 * part month). 'ceiling' = contributions on wages capped at the ceiling;
 * 'actual' = on full wages (EPS is always capped). Rounded to the rupee.
 */
export function pfForMonth(year: number, month: number, pfWage: number, basis: PfBasis, r: RuleSet): PfMonth {
  const { employee, employer, eps } = val(r, 'pf.rates')
  const segs = ceilingSegments(year, month, r)
  const capped = segs.reduce((acc, s) => acc + Math.min(pfWage, s.amount) * s.share, 0)
  const base = basis === 'ceiling' ? capped : pfWage
  const emp = Math.round(base * employee)
  const er = Math.round(base * employer)
  const pension = Math.min(er, Math.round(capped * eps))
  return { employee: emp, employer: er, eps: pension }
}

/** Monthly PF ceiling in force on a date (for the opt-out check at joining). */
export function ceilingOn(date: string, r: RuleSet): number {
  const seg = val(r, 'pf.wageCeiling').find((s) => s.from <= date && (!s.to || s.to >= date))
  return seg ? seg.amount : val(r, 'pf.wageCeiling').slice(-1)[0].amount
}

// ---------------------------------------------------------------------------
// Professional tax
// ---------------------------------------------------------------------------

export type Gender = 'male' | 'female'

function slabAmount(slabs: PtSlab[], income: number): number {
  for (const s of slabs) if (s.upTo === null || income <= s.upTo) return s.amount
  return 0
}

/**
 * Professional tax deducted in one month. `month` is 1-12 (February matters
 * in Maharashtra and Karnataka). Unknown states → 0. Half-yearly states
 * (Tamil Nadu) are spread evenly over 6 months.
 */
export function ptForMonth(stateCode: string, monthlyGross: number, gender: Gender, month: number, r: RuleSet): number {
  const st = val(r, 'pt.states')[stateCode]
  if (!st || st.men.length === 0) return 0
  const slabs = gender === 'female' && st.women ? st.women : st.men
  if (st.halfYearly) return paise(slabAmount(slabs, monthlyGross * 6) / 6)
  const amount = slabAmount(slabs, monthlyGross)
  const isTop = amount > 0 && amount === slabs[slabs.length - 1].amount
  if (month === 2 && isTop && st.februaryTopSlab) return st.februaryTopSlab
  return amount
}

/** True if the state's PT slabs have not been checked against the notification. */
export function ptStatus(stateCode: string, r: RuleSet) {
  return val(r, 'pt.states')[stateCode]?.status ?? 'unverified'
}

// ---------------------------------------------------------------------------
// ESI
// ---------------------------------------------------------------------------

/** Employee + employer ESI for one month (0 above the wage limit). Rounded up to the rupee. */
export function esiForMonth(monthlyGross: number, r: RuleSet): { employee: number; employer: number } {
  const e = val(r, 'esi')
  if (monthlyGross <= 0 || monthlyGross > e.wageLimitMonthly) return { employee: 0, employer: 0 }
  return { employee: Math.ceil(paise(monthlyGross * e.employee)), employer: Math.ceil(paise(monthlyGross * e.employer)) }
}

// ---------------------------------------------------------------------------
// Gratuity
// ---------------------------------------------------------------------------

export type EmploymentType = 'permanent' | 'fixed_term'

/** Gratuity earned per year of service on `monthlyWages`, and when it becomes payable. */
export function gratuityPerYear(monthlyWages: number, type: EmploymentType, r: RuleSet) {
  const g = val(r, 'gratuity')
  return {
    perYear: paise((g.daysPerYear / g.daysPerMonth) * monthlyWages),
    payableAfterYears: type === 'fixed_term' ? g.minYearsFixedTerm : g.minYearsPermanent,
    cap: g.cap,
  }
}

/** Total gratuity after `years` of service, capped. */
export function gratuityAfter(monthlyWages: number, years: number, r: RuleSet): number {
  const g = val(r, 'gratuity')
  return Math.min(g.cap, paise((g.daysPerYear / g.daysPerMonth) * monthlyWages * years))
}

// ---------------------------------------------------------------------------
// HRA (old regime only)
// ---------------------------------------------------------------------------

/**
 * Exempt HRA for a period: least of (HRA received, rent - 10% of basic+DA,
 * 50% / 40% of basic+DA). All three amounts must cover the same period.
 */
export function hraExemption(p: { basicDa: number; hraReceived: number; rentPaid: number; city: string }, r: RuleSet): number {
  const h = val(r, 'oldRegime.hra')
  const pct = h.metroCities.includes(p.city) ? h.metroPct : h.otherPct
  const exempt = Math.min(p.hraReceived, p.rentPaid - h.rentExcessOverPctOfSalary * p.basicDa, pct * p.basicDa)
  return Math.max(0, paise(exempt))
}

// ---------------------------------------------------------------------------
// Perquisites (both regimes)
// ---------------------------------------------------------------------------

export type CarType = 'none' | 'small' | 'ev' | 'large'

/** Taxable value of an employer car for `months` months. */
export function carPerquisite(type: CarType, driver: boolean, months: number, r: RuleSet): number {
  if (type === 'none') return 0
  const c = val(r, 'perquisites.car')
  const monthly = (type === 'large' ? c.largeMonthly : c.smallOrEvMonthly) + (driver ? c.driverMonthly : 0)
  return monthly * months
}

/** Gifts/vouchers: nil below the limit, the whole amount at or above it (a cliff). */
export function giftPerquisite(annualTotal: number, r: RuleSet): number {
  return annualTotal < val(r, 'perquisites.gifts').exemptBelow ? 0 : annualTotal
}

/**
 * Taxable part of a meal card for `months` months. Old regime: amount above
 * Rs 200 x 22 meals a month. New regime: fully taxable in conservative mode
 * (default — the exemption is disputed there), otherwise as in the old regime.
 */
export function mealTaxable(monthly: number, months: number, regime: 'old' | 'new', conservative: boolean, r: RuleSet): number {
  const m = val(r, 'perquisites.meals')
  if (regime === 'new' && conservative) return paise(monthly * months)
  return paise(Math.max(0, monthly - m.exemptPerMeal * m.mealsPerMonth) * months)
}
