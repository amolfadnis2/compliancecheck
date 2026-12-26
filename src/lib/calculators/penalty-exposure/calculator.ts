import { ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { PENALTY_RULES, gstLateFeeCap } from './rules'
import type { BusinessInput, PenaltyExposureResult, PenaltyRule } from './types'

/** The one assessment to put first for this business. */
export function recommendAssessment(
  input: Pick<BusinessInput, 'industry' | 'employeeCount' | 'annualTurnoverCr'>
): AssessmentType {
  if (input.industry === 'food') return ASSESSMENT_TYPES.FOOD_BUSINESS
  if (input.employeeCount >= 10) return ASSESSMENT_TYPES.STATUTORY_HEALTH
  if (input.annualTurnoverCr >= 0.4) return ASSESSMENT_TYPES.GST_COMPLIANCE
  return ASSESSMENT_TYPES.LABOUR_CODE
}

function forBusiness(rule: PenaltyRule, input: BusinessInput): PenaltyRule {
  if (rule.id !== 'gst_late_return') return rule
  const cap = gstLateFeeCap(input.annualTurnoverCr)
  return { ...rule, maxFine: cap, fine: `${rule.fine}. The late fee stops at ${formatPrice(cap)} per return.` }
}

/**
 * Lists the penalties the law allows for a business like this one. Amounts are
 * never added up or weighted by how likely they are: there is no reliable data
 * for that, and one business will not break every law at once.
 */
export function calculateExposure(input: BusinessInput): PenaltyExposureResult {
  const rules = PENALTY_RULES.filter((r) => r.appliesIf(input)).map((r) => forBusiness(r, input))
  const current = rules
    .filter((r) => !r.startsOn)
    .sort((a, b) => (b.maxFine ?? 0) - (a.maxFine ?? 0))
  const mainAssessment = recommendAssessment(input)
  const covered = rules.map((r) => r.assessment).filter((t): t is AssessmentType => t !== null)

  return {
    current,
    upcoming: rules.filter((r) => r.startsOn),
    highest: current.find((r) => !r.onlyIf && r.maxFine !== null) ?? null,
    mainAssessment,
    otherAssessments: Array.from(new Set(covered)).filter((t) => t !== mainAssessment),
  }
}
