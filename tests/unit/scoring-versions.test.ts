/**
 * Scorer fingerprints. If this fails, a scorer's output changed for the same
 * answers: bump that type in src/lib/assessments/scoring-versions.ts and add
 * the new fingerprint below under the new version (keep the old line).
 * Rows store scoring_version, so benchmarks only compare like with like.
 */
import { createHash } from 'crypto'
import { describe, it, expect } from 'vitest'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { SCORING_VERSIONS } from '@/lib/assessments/scoring-versions'
import { STATUTORY_HEALTH_QUESTIONS, calculateStatutoryHealthScore } from '@/lib/assessments/statutory-health-questions'
import { LABOUR_CODE_QUESTIONS, calculateLabourCodeScore } from '@/lib/assessments/labour-code-questions'
import { ALL_DPDP_QUESTIONS, calculateDPDPScore } from '@/lib/assessments/dpdp-questions'
import { ALL_FOOD_BUSINESS_QUESTIONS, calculateFoodBusinessScore } from '@/lib/assessments/food-business-questions'
import { ALL_POSH_QUESTIONS, calculatePOSHScore } from '@/lib/assessments/posh/posh-compliance-questions'
import { GST_QUESTIONS, calculateGstScore, type GstProfile } from '@/lib/assessments/gst-compliance-questions'
import {
  EMPLOYEE_RANGES,
  calculateComplianceScore,
  getFilteredPhase2Questions,
} from '@/lib/assessments/state-wise-compliance-questions'

const CYCLE = ['yes', 'no', 'partial', 'yes', 'na', 'no', 'yes']

function answers(questions: { id: string }[]): Record<string, string> {
  return Object.fromEntries(questions.map((q, i) => [q.id, CYCLE[i % CYCLE.length]]))
}

/** Only the numbers (not question text), so copy edits don't force a bump. */
function fingerprint(value: unknown): string {
  const v = value as Record<string, unknown>
  const scored = { overallScore: v.overallScore, categoryScores: v.categoryScores, phaseScores: v.phaseScores, maturityLevel: v.maturityLevel }
  return createHash('sha256').update(JSON.stringify(scored)).digest('hex').slice(0, 16)
}

const stateWiseQuestions = getFilteredPhase2Questions([], {
  APP_02: 'maharashtra',
  APP_03: 'same_as_registered',
  APP_04: 'it',
  APP_06: EMPLOYEE_RANGES[2].value,
} as Parameters<typeof getFilteredPhase2Questions>[1])

const gstProfile: GstProfile = { registered: true, turnoverBand: '10cr_20cr', composition: false, ecommerce: true, interstateGoods: true }

const SCORERS: Record<string, () => unknown> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: () => calculateStatutoryHealthScore(answers(STATUTORY_HEALTH_QUESTIONS)),
  [ASSESSMENT_TYPES.LABOUR_CODE]: () => calculateLabourCodeScore(answers(LABOUR_CODE_QUESTIONS)),
  [ASSESSMENT_TYPES.DPDP]: () =>
    calculateDPDPScore(answers(ALL_DPDP_QUESTIONS), { processesChildrenData: 'yes', processesHealthData: 'no', processesSensitiveData: 'yes' }),
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: () => calculateFoodBusinessScore(ALL_FOOD_BUSINESS_QUESTIONS, answers(ALL_FOOD_BUSINESS_QUESTIONS)),
  [ASSESSMENT_TYPES.POSH]: () => calculatePOSHScore(ALL_POSH_QUESTIONS, answers(ALL_POSH_QUESTIONS)),
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: () => calculateComplianceScore(answers(stateWiseQuestions), stateWiseQuestions),
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: () => calculateGstScore(answers(GST_QUESTIONS), gstProfile),
}

/** type -> scoring_version -> fingerprint of the scorer's output on the fixed answers. */
const KNOWN: Record<string, Record<string, string>> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: { '1': '9cf8d452b82b48ca' },
  // v2 changes only ir_7's middle option, which these fixed answers don't pick, so the fingerprint is unchanged
  [ASSESSMENT_TYPES.LABOUR_CODE]: { '1': 'f270894f6acbb34a', '2': 'f270894f6acbb34a' },
  [ASSESSMENT_TYPES.DPDP]: { '1': 'bec156ae5c4d2d56' },
  // v2 changes what fssai_validity_check asks, not its weight, so the fingerprint is unchanged
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: { '1': '6627064df1829db1', '2': '6627064df1829db1' },
  [ASSESSMENT_TYPES.POSH]: { '1': 'f46395ca68499f1c' },
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: { '1': '24e3dc4f4ebcdb88' },
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: { '1': '3a6ee28cc843b025' },
}

describe('scoring versions', () => {
  for (const [type, run] of Object.entries(SCORERS)) {
    it(`${type}: scorer output matches its recorded scoring_version`, () => {
      const version = SCORING_VERSIONS[type as keyof typeof SCORING_VERSIONS]
      expect(fingerprint(run()), `bump SCORING_VERSIONS.${type} and record the new fingerprint`).toBe(KNOWN[type][version])
    })
  }
})
