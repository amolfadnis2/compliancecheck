/**
 * Rule set for the offer-comparison / CTC engine.
 *
 * Every number the engine uses lives in ./rules/in-<year>.json as
 * { value, effectiveFrom, effectiveTo?, source, sourceUrl?, note, status }.
 * Next tax year = a new JSON file; the engine code does not change.
 *
 * This file holds only TypeScript types and plain helpers, so the browser
 * bundle stays free of zod. The zod schema that validates a rule set lives in
 * ./rules-schema.ts (tests / server only).
 */

import rulesJson from './rules/in-2026-27.json'

export type RuleStatus = 'verified' | 'disputed' | 'unverified'

export interface Rule<T> {
  value: T
  effectiveFrom: string
  effectiveTo?: string
  source: string
  sourceUrl?: string
  note: string
  status: RuleStatus
}

/** A tax slab: income up to `upTo` (null = no upper limit) is taxed at `rate`. */
export interface Slab {
  upTo: number | null
  rate: number
}

export interface SurchargeBand {
  above: number
  rate: number
}

export interface Rebate {
  max: number
  incomeLimit: number
  marginalRelief: boolean
}

/** A professional-tax slab: monthly salary up to `upTo` pays `amount`. */
export interface PtSlab {
  upTo: number | null
  amount: number
}

export interface PtState {
  status: RuleStatus
  /** Slabs for men (and for everyone when `women` is absent). Empty = no PT. */
  men: PtSlab[]
  women?: PtSlab[]
  /** Top-slab amount charged in February instead (Maharashtra: Rs 300). */
  februaryTopSlab?: number
  /** Tamil Nadu: thresholds and amounts are per half-year. */
  halfYearly?: boolean
}

export interface CeilingSegment {
  from: string
  to: string | null
  amount: number
}

export interface RuleValues {
  'newRegime.slabs': Slab[]
  'newRegime.stdDeduction': number
  'newRegime.rebate': Rebate
  'newRegime.surcharge': SurchargeBand[]
  'newRegime.employerNpsPct': number
  'oldRegime.slabs': Slab[]
  'oldRegime.stdDeduction': number
  'oldRegime.rebate': Rebate
  'oldRegime.surcharge': SurchargeBand[]
  'oldRegime.employerNpsPct': number
  'oldRegime.hra': { metroPct: number; otherPct: number; rentExcessOverPctOfSalary: number; metroCities: string[] }
  'oldRegime.sec80c': number
  'oldRegime.sec80ccd1b': number
  'oldRegime.sec80d': { self: number; selfSenior: number; parents: number; parentsSenior: number }
  'oldRegime.homeLoanInterest': number
  'oldRegime.sec80tta': number
  'oldRegime.childrenEducation': { perChildMonthly: number; maxChildren: number }
  'tax.cess': number
  'tax.rounding': { taxableIncomeTo: number; taxTo: number }
  'tax.employerRetirementCap': number
  'tax.employeePfInterestThreshold': number
  'perquisites.car': { smallOrEvMonthly: number; largeMonthly: number; driverMonthly: number }
  'perquisites.gifts': { exemptBelow: number }
  'perquisites.interestFreeLoan': { exemptUpTo: number }
  'perquisites.meals': { exemptPerMeal: number; mealsPerMonth: number; newRegimeConservativeDefault: boolean }
  'pf.rates': { employee: number; employer: number; eps: number }
  'pf.wageCeiling': CeilingSegment[]
  'labourCode.wageShareFloor': number
  gratuity: { daysPerYear: number; daysPerMonth: number; cap: number; minYearsPermanent: number; minYearsFixedTerm: number; ctcProvisionPct: number }
  esi: { wageLimitMonthly: number; employee: number; employer: number }
  'pt.annualCap': number
  'pt.states': Record<string, PtState>
  'sections.map': Record<string, string>
}

export type RuleKey = keyof RuleValues

export interface RuleSet {
  ruleSetVersion: string
  taxYear: string
  lastReviewed: string
  rules: { [K in RuleKey]: Rule<RuleValues[K]> }
}

/** The bundled rule set for Tax Year 2026-27 (validated in tests by rules-schema.ts). */
export const RULES_2026_27 = rulesJson as unknown as RuleSet

/** Read one rule's value: `val(rules, 'newRegime.stdDeduction')` → 75000. */
export function val<K extends RuleKey>(rules: RuleSet, key: K): RuleValues[K] {
  return rules.rules[key].value
}
