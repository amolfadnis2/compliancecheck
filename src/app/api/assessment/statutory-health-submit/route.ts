import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import {
  calculateStatutoryHealthScore,
  generateStatutoryHealthActionItems,
} from '@/lib/assessments/statutory-health-questions'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { checkRateLimit } from '@/lib/rate-limit'
import { resolvePartnerSubmission } from '@/lib/partner/persist-preparer'
import { upsertLegacyUser } from '@/lib/persistence/legacy-user'
import { captureServerException } from '@/lib/analytics/server'
import { resolveContactAndOrg } from '@/lib/persistence/identity'
import { submissionMeta } from '@/lib/persistence/acquisition'
import { recordFromRow } from '@/lib/persistence/answers-findings'
import {
  consentRequiredResponse,
  parseConsentPayload,
  recordAssessmentConsent,
} from '@/lib/consent/assessment-consent'

const ROUTE = 'assessment/statutory-health-submit'

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
    if (!checkRateLimit(`submit:${ip}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': '60' } })
    }

    const body = await request.json()
    const { userDetails, responses } = body as {
      userDetails: {
        fullName: string
        email: string
        phone: string
        companyName: string
        state: string
        employeeCount: string
        industry: string
      }
      responses: Record<string, string>
    }

    // Required consent box must be ticked — checked before any DB write
    const consent = parseConsentPayload(body)
    if (!consent) return consentRequiredResponse()

    if (!userDetails || !responses) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    const { overallScore, categoryScores, questionsAnswered, totalQuestions } =
      calculateStatutoryHealthScore(responses)

    const actionItems = generateStatutoryHealthActionItems(responses)

    const companyDetails = {
      company_name: userDetails.companyName,
      industry: userDetails.industry,
      employee_count: userDetails.employeeCount,
      state: userDetails.state,
      contact_name: userDetails.fullName,
      email: userDetails.email,
    }

    // Read at request time (not module level) so a missing env never breaks the build
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    // No Supabase configured — return a temp ID the results page can handle
    if (!supabaseUrl || !supabaseServiceKey) {
      const tempId = `temp_${Date.now()}`
      return NextResponse.json({
        success: true,
        assessmentId: tempId,
        storageType: 'local',
        assessmentData: {
          id: tempId,
          assessment_type: ASSESSMENT_TYPES.STATUTORY_HEALTH,
          status: 'completed',
          overall_score: overallScore,
          category_scores: categoryScores,
          action_items: actionItems,
          responses: { userDetails, answers: responses },
          created_at: new Date().toISOString(),
        },
        overallScore,
        categoryScores,
        actionItems,
        questionsAnswered,
        totalQuestions,
        companyDetails,
      })
    }

    const supabase = createClient(supabaseUrl, supabaseServiceKey)

    // Step 1: find-or-create the user (email normalised, details refreshed)
    const finalUserId = await upsertLegacyUser(supabase, userDetails, ROUTE)

    // Step 2: create company record
    let companyId: string | null = null
    const { data: newCompany, error: companyError } = await supabase
      .from('companies')
      .insert({
        user_id: finalUserId,
        company_name: userDetails.companyName,
        industry_type: userDetails.industry,
        employee_count: userDetails.employeeCount,
        registered_state: userDetails.state,
      })
      .select()
      .single()

    if (companyError) void captureServerException(companyError, { route: ROUTE, step: 'companies_insert' })
    else companyId = newCompany.id

    // Partner mode (CA/CS/lawyer filling in for a client): branding snapshot
    const partner = await resolvePartnerSubmission(supabase, body)
    // Contact + organization (dual-write alongside users/companies)
    const identity = await resolveContactAndOrg(supabase, userDetails, { route: ROUTE, asPartner: !!partner.preparedBy, preparerId: partner.preparerId })

    // Step 3: create assessment record with computed scores
    const { data: assessment, error: assessmentError } = await supabase
      .from('assessments')
      .insert({
        user_id: finalUserId,
        company_id: companyId,
        payment_id: null,
        assessment_type: ASSESSMENT_TYPES.STATUTORY_HEALTH,
        ...partner.columns,
        ...identity.columns,
        ...submissionMeta(ASSESSMENT_TYPES.STATUTORY_HEALTH, body, !!partner.preparedBy),
        status: 'completed',
        responses: {
          userDetails,
          answers: responses,
        },
        overall_score: overallScore,
        category_scores: categoryScores,
        action_items: actionItems,
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (assessmentError) {
      void captureServerException(assessmentError, { route: ROUTE, step: 'assessments_insert' })
      // DB write failed — fall back to temp ID so the page can save locally
      const tempId = `temp_${Date.now()}`
      return NextResponse.json({
        success: true,
        assessmentId: tempId,
        storageType: 'local',
        assessmentData: {
          id: tempId,
          assessment_type: ASSESSMENT_TYPES.STATUTORY_HEALTH,
          status: 'completed',
          overall_score: overallScore,
          category_scores: categoryScores,
          action_items: actionItems,
          responses: { userDetails, answers: responses },
          created_at: new Date().toISOString(),
        },
        overallScore,
        categoryScores,
        actionItems,
        questionsAnswered,
        totalQuestions,
        companyDetails,
        message: 'Assessment calculated (database save failed)',
      })
    }

    await recordFromRow(supabase, assessment, { table: 'assessments', type: ASSESSMENT_TYPES.STATUTORY_HEALTH, route: ROUTE })
    await recordAssessmentConsent(
      supabase,
      { email: userDetails.email, consent, source: ASSESSMENT_TYPES.STATUTORY_HEALTH, ip: ip === 'unknown' ? null : ip },
      ROUTE
    )

    return NextResponse.json({
      success: true,
      assessmentId: assessment.id,
      storageType: 'database',
      userId: finalUserId,
      companyId,
      preparerId: partner.preparerId,
      overallScore,
      categoryScores,
      actionItems,
      questionsAnswered,
      totalQuestions,
      companyDetails,
    })
  } catch (error) {
    void captureServerException(error, { route: ROUTE, step: 'unhandled' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
