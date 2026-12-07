import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { checkRateLimit } from '@/lib/rate-limit'
import { resolvePartnerSubmission } from '@/lib/partner/persist-preparer'
import {
  calculateDPDPScore,
  generateDPDPActionItems,
  calculateRiskMultipliers
} from '@/lib/assessments/dpdp-questions'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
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

const ROUTE = 'assessment/dpdp-submit'

// Lazy-init admin client — module-level init breaks Netlify build when env vars are absent
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _supabase: any = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function getSupabase(): any {
  if (!_supabase) {
    _supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } }
    )
  }
  return _supabase
}

// Type definition for organization profile.
// fullName/email/phone/companyName come from the contact step at the end of
// the assessment (merged into organizationProfile by the page). They stay
// optional so an older client's payload without them is still accepted.
interface OrganizationProfile {
  fullName?: string;
  email?: string;
  phone?: string;
  companyName?: string;
  state: string;
  employeeCount: string;
  industry: string;
  revenue: string;
  processesChildrenData: string;
  processesHealthData: string;
  processesSensitiveData: string;
  crossBorderTransfers: string;
}

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
    if (!checkRateLimit(`submit:${ip}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': '60' } })
    }

    const body = await req.json()
    const { organizationProfile, responses } = body as {
      organizationProfile: OrganizationProfile;
      responses: Record<string, string>;
    }

    // Required consent box must be ticked — checked before any DB write
    const consent = parseConsentPayload(body)
    if (!consent) return consentRequiredResponse()

    // Calculate scores using shared function
    const scoreResults = calculateDPDPScore(responses, {
      processesChildrenData: organizationProfile.processesChildrenData,
      processesHealthData: organizationProfile.processesHealthData,
      processesSensitiveData: organizationProfile.processesSensitiveData
    })

    // Generate action items
    const actionItems = generateDPDPActionItems(responses, {
      processesChildrenData: organizationProfile.processesChildrenData,
      processesHealthData: organizationProfile.processesHealthData
    })

    // Calculate risk multipliers
    const riskMultipliers = calculateRiskMultipliers({
      processesChildrenData: organizationProfile.processesChildrenData === 'yes',
      processesHealthData: organizationProfile.processesHealthData === 'yes',
      processesFinancialData: organizationProfile.processesSensitiveData === 'yes',
      crossBorderTransfers: organizationProfile.crossBorderTransfers === 'yes',
      revenue: organizationProfile.revenue
    })

    // Try to save to database
    let assessmentId = `local_${Date.now()}`
    let partner: Awaited<ReturnType<typeof resolvePartnerSubmission>> = await resolvePartnerSubmission(null, body)

    try {
      if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
        throw new Error('Supabase not configured')
      }

      const supabase = getSupabase()

      // Partner mode: the contact step's name/email/phone are the partner's
      // own; fall back to the partner snapshot if an older client sent none.
      partner = await resolvePartnerSubmission(supabase, body)
      if (partner.preparedBy) {
        organizationProfile.fullName = organizationProfile.fullName || partner.preparedBy.preparerName
        organizationProfile.email = organizationProfile.email || partner.preparedBy.email
        organizationProfile.phone = organizationProfile.phone || partner.preparedBy.phone
      }

      // Contact info is optional: with no email the row belongs to the
      // anonymous user (assessments.user_id is NOT NULL).
      const userId = await upsertLegacyUser(supabase, organizationProfile, ROUTE)
      // Contact + organization (dual-write alongside users)
      const identity = await resolveContactAndOrg(supabase, organizationProfile, { route: ROUTE, asPartner: !!partner.preparedBy, preparerId: partner.preparerId })

      const { data, error } = await supabase
        .from('assessments')
        .insert({
          user_id: userId,
          ...partner.columns,
          ...identity.columns,
          ...submissionMeta(ASSESSMENT_TYPES.DPDP, body, !!partner.preparedBy),
          user_details: {
            fullName: organizationProfile.fullName,
            email: organizationProfile.email,
            phone: organizationProfile.phone,
            companyName: organizationProfile.companyName,
            state: organizationProfile.state,
            employeeCount: organizationProfile.employeeCount,
            industry: organizationProfile.industry,
            revenue: organizationProfile.revenue,
            processesChildrenData: organizationProfile.processesChildrenData === 'yes',
            processesHealthData: organizationProfile.processesHealthData === 'yes',
            processesSensitiveData: organizationProfile.processesSensitiveData === 'yes',
            crossBorderTransfers: organizationProfile.crossBorderTransfers === 'yes'
          },
          assessment_type: ASSESSMENT_TYPES.DPDP,
          status: 'completed',
          responses,
          overall_score: scoreResults.overallScore,
          category_scores: scoreResults.phaseScores,
          maturity_level: scoreResults.maturityLevel,
          risk_multipliers: riskMultipliers,
          action_items: actionItems
        })
        .select()
        .single()

      if (error) throw error
      if (data) {
        assessmentId = data.id
        await recordFromRow(supabase, data, { table: 'assessments', type: ASSESSMENT_TYPES.DPDP, route: ROUTE })
        await recordAssessmentConsent(
          supabase,
          { email: organizationProfile.email, consent, source: ASSESSMENT_TYPES.DPDP, ip: ip === 'unknown' ? null : ip },
          ROUTE
        )
      }
    } catch (dbError) {
      void captureServerException(dbError, { route: ROUTE, step: 'assessments_insert' })
      // Continue with local ID - results will use localStorage
    }

    return NextResponse.json({
      success: true,
      assessmentId,
      preparerId: partner.preparerId,
      overallScore: scoreResults.overallScore,
      categoryScores: scoreResults.phaseScores,
      maturityLevel: scoreResults.maturityLevel,
      questionsAnswered: scoreResults.questionsAnswered,
      totalQuestions: scoreResults.totalQuestions,
      actionItems,
      riskMultipliers
    })
  } catch (error) {
    void captureServerException(error, { route: ROUTE, step: 'unhandled' })
    return NextResponse.json(
      { error: 'Failed to process assessment' },
      { status: 500 }
    )
  }
}
