/**
 * Income-tax for one tax year, old or new regime.
 *
 * Order of steps (same for both regimes):
 *   1. taxable income rounded to the nearest Rs 10
 *   2. slab tax
 *   3. rebate (s.156). New regime: marginal relief above Rs 12 lakh, so tax
 *      never exceeds the income above Rs 12 lakh. Old regime: no relief.
 *   4. surcharge, with marginal relief at each threshold (tax + surcharge
 *      never rises by more than the income above the threshold)
 *   5. 4% cess on (tax + surcharge)
 *   6. total rounded to the nearest Rs 10
 */

import { val, type RuleSet, type Slab, type SurchargeBand } from './rules'
import { paise, roundTo } from './money'

export type Regime = 'new' | 'old'

export interface TaxBreakdown {
  regime: Regime
  taxableIncome: number
  slabTax: number
  rebate: number
  /** Tax after rebate / rebate marginal relief. */
  taxAfterRebate: number
  surcharge: number
  /** Surcharge marginal relief already deducted from `surcharge`. */
  surchargeRelief: number
  cess: number
  /** Final tax, rounded to the nearest Rs 10. */
  total: number
}

/** Plain slab tax on `income` (no rebate, surcharge or cess). */
export function slabTax(income: number, slabs: Slab[]): number {
  let tax = 0
  let lower = 0
  for (const s of slabs) {
    const upper = s.upTo ?? Infinity
    if (income > lower) tax += (Math.min(income, upper) - lower) * s.rate
    lower = upper
  }
  return paise(tax)
}

function rules(regime: Regime, r: RuleSet) {
  return regime === 'new'
    ? { slabs: val(r, 'newRegime.slabs'), rebate: val(r, 'newRegime.rebate'), surcharge: val(r, 'newRegime.surcharge') }
    : { slabs: val(r, 'oldRegime.slabs'), rebate: val(r, 'oldRegime.rebate'), surcharge: val(r, 'oldRegime.surcharge') }
}

/** Tax after the s.156 rebate (and, in the new regime, its marginal relief). */
function afterRebate(income: number, regime: Regime, r: RuleSet): { slab: number; rebate: number; tax: number } {
  const { slabs, rebate } = rules(regime, r)
  const slab = slabTax(income, slabs)
  if (income <= rebate.incomeLimit) {
    const reb = Math.min(slab, rebate.max)
    return { slab, rebate: reb, tax: paise(slab - reb) }
  }
  if (rebate.marginalRelief) {
    const tax = Math.min(slab, income - rebate.incomeLimit)
    return { slab, rebate: paise(slab - tax), tax: paise(tax) }
  }
  return { slab, rebate: 0, tax: slab }
}

function surchargeRate(income: number, bands: SurchargeBand[]): number {
  let rate = 0
  for (const b of bands) if (income > b.above) rate = b.rate
  return rate
}

/** Tax + surcharge before cess, with surcharge marginal relief. */
function withSurcharge(income: number, regime: Regime, r: RuleSet) {
  const bands = rules(regime, r).surcharge
  const base = afterRebate(income, regime, r)
  const rate = surchargeRate(income, bands)
  const gross = paise(base.tax * rate)
  if (rate === 0) return { ...base, surcharge: 0, relief: 0 }

  // Threshold just crossed: the highest band below this income.
  const threshold = [...bands].reverse().find((b) => income > b.above)!.above
  const atThreshold = afterRebate(threshold, regime, r).tax * (1 + surchargeRate(threshold, bands))
  const cap = atThreshold + (income - threshold)
  const relief = Math.max(0, paise(base.tax + gross - cap))
  return { ...base, surcharge: paise(gross - relief), relief }
}

/** Full tax computation for one regime. `taxableIncome` is before rounding. */
export function computeTax(taxableIncome: number, regime: Regime, r: RuleSet): TaxBreakdown {
  const { taxableIncomeTo, taxTo } = val(r, 'tax.rounding')
  const income = Math.max(0, roundTo(taxableIncome, taxableIncomeTo))
  const s = withSurcharge(income, regime, r)
  const cess = paise((s.tax + s.surcharge) * val(r, 'tax.cess'))
  return {
    regime,
    taxableIncome: income,
    slabTax: s.slab,
    rebate: s.rebate,
    taxAfterRebate: s.tax,
    surcharge: s.surcharge,
    surchargeRelief: s.relief,
    cess,
    total: roundTo(s.tax + s.surcharge + cess, taxTo),
  }
}

/**
 * Unrounded tax (incl. surcharge and cess) — used for the break-even search,
 * where Rs 10 rounding steps would make the answer jump.
 */
export function exactTax(taxableIncome: number, regime: Regime, r: RuleSet): number {
  const s = withSurcharge(Math.max(0, taxableIncome), regime, r)
  return (s.tax + s.surcharge) * (1 + val(r, 'tax.cess'))
}

/**
 * Regime break-even for a salaried person with gross salary `gross`:
 * the old regime wins only if deductions beyond its standard deduction
 * exceed the returned amount (rounded to the rupee).
 *
 * `newRegimeExtraDeductions` = deductions the new regime also allows
 * (e.g. employer NPS), so both sides are compared fairly.
 */
export function regimeBreakEven(gross: number, r: RuleSet, newRegimeExtraDeductions = 0): number {
  const newTax = exactTax(gross - val(r, 'newRegime.stdDeduction') - newRegimeExtraDeductions, 'new', r)
  const oldBase = gross - val(r, 'oldRegime.stdDeduction')
  if (exactTax(oldBase, 'old', r) <= newTax) return 0
  // Old-regime tax falls as deductions rise: binary-search the smallest
  // deduction at which old tax <= new tax.
  let lo = 0
  let hi = Math.max(0, oldBase)
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (exactTax(oldBase - mid, 'old', r) <= newTax + 1e-9) hi = mid
    else lo = mid
  }
  return Math.round(hi)
}
