/**
 * Scorer version per assessment / calculator type, stored on every row as
 * `scoring_version` (with `question_set_version` = ASSESSMENT_LAST_REVIEWED).
 *
 * BUMP the number whenever a scorer's output changes for the same answers
 * (weights, formula, which questions count). tests/unit/scoring-versions.test.ts
 * fingerprints each scorer and fails until you bump the version here and
 * record the new fingerprint there — so scores from different scorers are
 * never silently compared in benchmarks.
 */

import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

export const SCORING_VERSIONS = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: '1',
  [ASSESSMENT_TYPES.LABOUR_CODE]: '2', // 2: ir_7 counts a recorded departure from LIFO as compliant (IR Code s.71)
  [ASSESSMENT_TYPES.DPDP]: '1',
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: '1',
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: '2', // 2: fssai_validity_check asks about the annual fee and return, not 6 months of validity (licences no longer expire)
  [ASSESSMENT_TYPES.POSH]: '1',
  [ASSESSMENT_TYPES.AUTO_DEALER]: '4', // 3: Professional Tax questions also count for Madhya Pradesh and Punjab; 4: AD_P4_021 (used vehicles) added
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: '1',
  ctc_calculator: '1',
  gratuity_calculator: '1',
  penalty_exposure: '1',
} as const

export type ScoredType = keyof typeof SCORING_VERSIONS
