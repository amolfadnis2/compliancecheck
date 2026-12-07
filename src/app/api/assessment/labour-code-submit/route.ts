import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { resolvePartnerSubmission } from '@/lib/partner/persist-preparer'
import { upsertLegacyUser } from '@/lib/persistence/legacy-user'
import { captureServerException } from '@/lib/analytics/server'
import {
  calculateLabourCodeScore,
  generateLabourCodeActionItems,
  type IndustryType,
  type EmployeeCountRange,
} from '@/lib/assessments/labour-code-questions'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { resolveContactAndOrg } from '@/lib/persistence/identity'
import { submissionMeta } from '@/lib/persistence/acquisition'
import { recordFromRow } from '@/lib/persistence/answers-findings'
import {
  consentRequiredResponse,
  parseConsentPayload,
  recordAssessmentConsent,
} from '@/lib/consent/assessment-consent'

const ROUTE = 'assessment/labour-code-submit'

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
    if (!checkRateLimit(`submit:${ip}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': '60' } })
    }

    const body = await request.json()
    const { userDetails, responses, assessmentType, filteredQuestionCount } = body

    // Required consent box must be ticked — checked before any DB write
    const consent = parseConsentPayload(body)
    if (!consent) return consentRequiredResponse()

    // Validate required fields
    if (!userDetails || !responses) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      )
    }

    // Extract industry and employee count for filtered scoring
    const industry = userDetails.industry as IndustryType
    const employeeCount = userDetails.employeeCount as EmployeeCountRange

    // Calculate scores using filtered questions
    const { overallScore, categoryScores, questionsAnswered, totalQuestions } = 
      calculateLabourCodeScore(responses, industry, employeeCount)

    // Generate action items using filtered questions
    const actionItems = generateLabourCodeActionItems(responses, industry, employeeCount)

    // Read at request time (not module level) so a missing env never breaks the build
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    // Try to save to Supabase if credentials exist
    if (supabaseUrl && supabaseServiceKey) {
      const supabase = createClient(supabaseUrl, supabaseServiceKey)
      
      // Step 1: find-or-create the user (email normalised, details refreshed)
      const finalUserId = await upsertLegacyUser(supabase, {
        email: userDetails.contactEmail,
        fullName: userDetails.contactName,
        phone: userDetails.phone,
        companyName: userDetails.companyName,
        state: userDetails.state,
        employeeCount: userDetails.employeeCount,
        industry: userDetails.industry,
      }, ROUTE)

      // Step 2: Create a company record for this user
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

      if (companyError) {
        void captureServerException(companyError, { route: ROUTE, step: 'companies_insert' })
        // Continue without company - it's optional
      } else {
        companyId = newCompany.id
      }

      // Partner mode (CA/CS/lawyer filling in for a client): branding snapshot
      const partner = await resolvePartnerSubmission(supabase, body)
      // Contact + organization (dual-write alongside users/companies)
      const identity = await resolveContactAndOrg(supabase, { email: userDetails.contactEmail, fullName: userDetails.contactName, phone: userDetails.phone, companyName: userDetails.companyName, state: userDetails.state, employeeCount: userDetails.employeeCount, industry: userDetails.industry }, { route: ROUTE, asPartner: !!partner.preparedBy, preparerId: partner.preparerId })

      // Step 3: Create the assessment record
      const assessmentData = {
        ...partner.columns,
        ...identity.columns,
        ...submissionMeta(ASSESSMENT_TYPES.LABOUR_CODE, body, !!partner.preparedBy),
        user_id: finalUserId,
        company_id: companyId,
        payment_id: null,
        assessment_type: assessmentType || ASSESSMENT_TYPES.LABOUR_CODE,
        status: 'completed',
        responses: {
          userDetails,
          answers: responses,
          filteredQuestionCount: filteredQuestionCount || totalQuestions,
        },
        overall_score: overallScore,
        category_scores: categoryScores,
        action_items: actionItems,
        started_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
      }

      const { data: assessment, error: assessmentError } = await supabase
        .from('assessments')
        .insert(assessmentData)
        .select()
        .single()

      if (assessmentError) {
        void captureServerException(assessmentError, { route: ROUTE, step: 'assessments_insert' })
        // Return calculated results even if DB save fails
        return NextResponse.json({
          success: true,
          assessmentId: `temp_${Date.now()}`,
          overallScore,
          categoryScores,
          actionItems,
          questionsAnswered,
          totalQuestions,
          companyDetails: {
            company_name: userDetails.companyName,
            industry: userDetails.industry,
            employee_count: userDetails.employeeCount,
            state: userDetails.state,
            contact_name: userDetails.contactName,
            email: userDetails.contactEmail,
          },
          message: 'Assessment calculated (database save failed)',
        })
      }

      await recordFromRow(supabase, assessment, { table: 'assessments', type: ASSESSMENT_TYPES.LABOUR_CODE, route: ROUTE })
      await recordAssessmentConsent(
        supabase,
        { email: userDetails.contactEmail, consent, source: ASSESSMENT_TYPES.LABOUR_CODE, ip: ip === 'unknown' ? null : ip },
        ROUTE
      )

      return NextResponse.json({
        success: true,
        assessmentId: assessment.id,
        preparerId: partner.preparerId,
        userId: finalUserId,
        companyId: companyId,
        overallScore,
        categoryScores,
        actionItems,
        questionsAnswered,
        totalQuestions,
        companyDetails: {
          company_name: userDetails.companyName,
          industry: userDetails.industry,
          employee_count: userDetails.employeeCount,
          state: userDetails.state,
          contact_name: userDetails.contactName,
          email: userDetails.contactEmail,
        },
      })
    }

    // No Supabase configured - return calculated results with temp ID
    return NextResponse.json({
      success: true,
      assessmentId: `temp_${Date.now()}`,
      overallScore,
      categoryScores,
      actionItems,
      questionsAnswered,
      totalQuestions,
      companyDetails: {
        company_name: userDetails.companyName,
        industry: userDetails.industry,
        employee_count: userDetails.employeeCount,
        state: userDetails.state,
        contact_name: userDetails.contactName,
        email: userDetails.contactEmail,
      },
      message: 'Assessment calculated (database not configured)',
    })

  } catch (error) {
    void captureServerException(error, { route: ROUTE, step: 'unhandled' })
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
