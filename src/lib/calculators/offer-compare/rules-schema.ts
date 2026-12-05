/**
 * Zod schema for an offer-compare rule set. Used by tests (and later on the
 * server) to reject a malformed rules file before the engine ever sees it.
 * Kept separate from ./rules.ts so zod stays out of the browser bundle.
 */

import { z } from 'zod'
import type { RuleSet } from './rules'

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const rate = z.number().min(0).max(1)
const money = z.number().min(0)

function rule<T extends z.ZodTypeAny>(value: T) {
  return z.object({
    value,
    effectiveFrom: isoDate,
    effectiveTo: isoDate.optional(),
    source: z.string().min(3),
    sourceUrl: z.string().url().optional(),
    note: z.string().min(3),
    status: z.enum(['verified', 'disputed', 'unverified']),
  })
}

/** Slabs must rise strictly and end with an open-ended (null) slab. */
const slabs = z
  .array(z.object({ upTo: money.nullable(), rate }))
  .min(2)
  .refine((s) => s[s.length - 1].upTo === null && s.slice(0, -1).every((x, i) => x.upTo !== null && (i === 0 || x.upTo > (s[i - 1].upTo as number))), {
    message: 'slabs must rise and end with upTo: null',
  })

const surcharge = z.array(z.object({ above: money, rate })).refine((b) => b.every((x, i) => i === 0 || x.above > b[i - 1].above), {
  message: 'surcharge thresholds must rise',
})

const rebate = z.object({ max: money, incomeLimit: money, marginalRelief: z.boolean() })
const ptSlabs = z.array(z.object({ upTo: money.nullable(), amount: money }))

export const ruleSetSchema = z.object({
  ruleSetVersion: z.string().min(1),
  taxYear: z.string().regex(/^\d{4}-\d{2}$/),
  lastReviewed: isoDate,
  rules: z.object({
    'newRegime.slabs': rule(slabs),
    'newRegime.stdDeduction': rule(money),
    'newRegime.rebate': rule(rebate),
    'newRegime.surcharge': rule(surcharge),
    'newRegime.employerNpsPct': rule(rate),
    'oldRegime.slabs': rule(slabs),
    'oldRegime.stdDeduction': rule(money),
    'oldRegime.rebate': rule(rebate),
    'oldRegime.surcharge': rule(surcharge),
    'oldRegime.employerNpsPct': rule(rate),
    'oldRegime.hra': rule(z.object({ metroPct: rate, otherPct: rate, rentExcessOverPctOfSalary: rate, metroCities: z.array(z.string()).min(1) })),
    'oldRegime.sec80c': rule(money),
    'oldRegime.sec80ccd1b': rule(money),
    'oldRegime.sec80d': rule(z.object({ self: money, selfSenior: money, parents: money, parentsSenior: money })),
    'oldRegime.homeLoanInterest': rule(money),
    'oldRegime.sec80tta': rule(money),
    'oldRegime.childrenEducation': rule(z.object({ perChildMonthly: money, maxChildren: z.number().int().min(0) })),
    'tax.cess': rule(rate),
    'tax.rounding': rule(z.object({ taxableIncomeTo: z.number().positive(), taxTo: z.number().positive() })),
    'tax.employerRetirementCap': rule(money),
    'tax.employeePfInterestThreshold': rule(money),
    'perquisites.car': rule(z.object({ smallOrEvMonthly: money, largeMonthly: money, driverMonthly: money })),
    'perquisites.gifts': rule(z.object({ exemptBelow: money })),
    'perquisites.interestFreeLoan': rule(z.object({ exemptUpTo: money })),
    'perquisites.meals': rule(z.object({ exemptPerMeal: money, mealsPerMonth: z.number().int().positive(), newRegimeConservativeDefault: z.boolean() })),
    'pf.rates': rule(z.object({ employee: rate, employer: rate, eps: rate })),
    'pf.wageCeiling': rule(z.array(z.object({ from: isoDate, to: isoDate.nullable(), amount: money })).min(1)),
    'labourCode.wageShareFloor': rule(rate),
    gratuity: rule(
      z.object({
        daysPerYear: z.number().positive(),
        daysPerMonth: z.number().positive(),
        cap: money,
        minYearsPermanent: z.number().positive(),
        minYearsFixedTerm: z.number().positive(),
        ctcProvisionPct: rate,
      })
    ),
    esi: rule(z.object({ wageLimitMonthly: money, employee: rate, employer: rate })),
    'pt.annualCap': rule(money),
    'pt.states': rule(
      z.record(
        z.string().regex(/^[A-Z]{2}$/),
        z.object({
          status: z.enum(['verified', 'disputed', 'unverified']),
          men: ptSlabs,
          women: ptSlabs.optional(),
          februaryTopSlab: money.optional(),
          halfYearly: z.boolean().optional(),
        })
      )
    ),
    'sections.map': rule(z.record(z.string(), z.string())),
  }),
})

/** Throws a readable error if `raw` is not a valid rule set. */
export function parseRuleSet(raw: unknown): RuleSet {
  return ruleSetSchema.parse(raw) as RuleSet
}
