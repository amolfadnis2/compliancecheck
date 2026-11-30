import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'

import { APPLICABILITY_QUESTIONS } from '@/lib/assessments/auto-dealer/applicability-questions'
import { PHASE2_STATUTORY_QUESTIONS as PHASE_2_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-2-statutory'
import { PHASE3_WORKSHOP_EHS_QUESTIONS as PHASE_3_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-3-workshop-ehs'
import { PHASE4_DEALER_SPECIFIC_QUESTIONS as PHASE_4_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-4-dealer-specific'
import { PHASE5_EPR_QUESTIONS as PHASE_5_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-5-epr'
import { PHASE6_DATA_CORPORATE_QUESTIONS as PHASE_6_QUESTIONS } from '@/lib/assessments/auto-dealer/phase-6-data-corporate'
import {
  buildApplicabilityProfileFromResponses,
  computePhaseScores,
  computeOverallScore,
  generateGapAnalysis,
  computePriceTier,
} from '@/lib/assessments/auto-dealer/rules-engine'
import type { Responses } from '@/types/auto-dealer'
import { captureServerException } from '@/lib/analytics/server'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { recordFromRow } from '@/lib/persistence/answers-findings'

const ROUTE = 'assessment/auto-dealer/submit'

const ALL_QUESTIONS = [
  ...APPLICABILITY_QUESTIONS,
  ...PHASE_2_QUESTIONS,
  ...PHASE_3_QUESTIONS,
  ...PHASE_4_QUESTIONS,
  ...PHASE_5_QUESTIONS,
  ...PHASE_6_QUESTIONS,
]

// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _supabase: any = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getSupabase(): any {
  if (!_supabase) {
    _supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }
  return _supabase
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as {
      assessmentId?: string
      phase?: number
      responses?: Responses
      durationSeconds?: number
    }
    const { assessmentId, phase, responses } = body

    if (!assessmentId || !responses) {
      return NextResponse.json({ success: false, error: 'assessmentId and responses are required' }, { status: 400 })
    }

    const supabase = getSupabase()

    // Fetch existing responses from DB to merge (phase-by-phase submission)
    const { data: existing } = await supabase
      .from('auto_dealer_assessments')
      .select('responses, applicability_profile, organization_id, question_set_version')
      .eq('id', assessmentId)
      .single()

    const existingResponses: Responses = (existing?.responses as Responses) ?? {}
    const mergedResponses: Responses = { ...existingResponses, ...responses }

    const profile = buildApplicabilityProfileFromResponses(mergedResponses)
    const phaseScores = computePhaseScores(profile, ALL_QUESTIONS, mergedResponses)
    const overallScore = computeOverallScore(phaseScores)
    const gapAnalysis = generateGapAnalysis(profile, ALL_QUESTIONS, mergedResponses)
    const tier = computePriceTier(profile, ALL_QUESTIONS)

    // Build update payload
    const updatePayload: Record<string, unknown> = {
      responses: mergedResponses,
      applicability_profile: profile,
      phase_scores: phaseScores,
      gap_analysis: gapAnalysis,
      overall_score: overallScore.score,
      compliance_status: overallScore.status,
      price_tier: tier,
      labour_regime: profile.labourRegime,
    }

    const { error: updateError } = await supabase
      .from('auto_dealer_assessments')
      .update(updatePayload)
      .eq('id', assessmentId)

    if (updateError) {
      void captureServerException(updateError, { route: ROUTE, step: 'update' })
      return NextResponse.json({ success: false, error: 'Failed to save answers' }, { status: 500 })
    }

    await recordFromRow(
      supabase,
      { id: assessmentId, ...updatePayload, organization_id: existing?.organization_id ?? null, question_set_version: existing?.question_set_version ?? null },
      {
        table: 'auto_dealer_assessments',
        type: ASSESSMENT_TYPES.AUTO_DEALER,
        route: ROUTE,
        findings: gapAnalysis.map((g) => ({ questionId: g.questionId, severity: g.severity, title: g.title, category: g.phaseName })),
      }
    )

    return NextResponse.json({
      success: true,
      phase,
      overallScore,
      phaseScores,
    })
  } catch (err) {
    void captureServerException(err, { route: ROUTE, step: 'unhandled' })
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
