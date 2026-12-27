import { NextRequest, NextResponse } from 'next/server'
import { Resend } from 'resend'
import { createClient } from '@supabase/supabase-js'
import { upsertLegacyUser } from '@/lib/persistence/legacy-user'
import { captureServerException } from '@/lib/analytics/server'
import { resolveContactAndOrg } from '@/lib/persistence/identity'
import { submissionMeta } from '@/lib/persistence/acquisition'
import {
  consentRequiredResponse,
  parseConsentPayload,
  recordAssessmentConsent,
} from '@/lib/consent/assessment-consent'
import { calculateExposure, recommendAssessment } from '@/lib/calculators/penalty-exposure/calculator'
import { PENALTIES_CHECKED_ON } from '@/lib/calculators/penalty-exposure/rules'
import { generatePenaltyPDF } from '@/lib/calculators/penalty-exposure/pdf-generator'
import {
  EMPLOYEE_SNAP_POINTS,
  INDUSTRY_OPTIONS,
  TURNOVER_BAND_TO_CR,
  type BusinessInput,
} from '@/lib/calculators/penalty-exposure/types'
import { checkRateLimit } from '@/lib/rate-limit'
import { formatReviewDate } from '@/lib/constants/assessment-types'
import { formatPrice, INDIAN_STATES } from '@/lib/constants/india'
import { describeAssessment, getAssessmentMeta } from '@/lib/seo/assessment-meta'

const SITE = 'https://compliancecheck.co.in'

const ROUTE = 'calculators/penalty-report'

let resend: Resend | null = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let _supabase: any = null

function getResendClient(): Resend {
  if (!resend) {
    resend = new Resend(process.env.RESEND_API_KEY)
  }
  return resend as Resend
}

function getSupabase() {
  if (!_supabase) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY
    if (url && key) _supabase = createClient(url, key)
  }
  return _supabase
}

/**
 * The calculator form's answers, or null if any is not one the form offers.
 * They are printed in the PDF, so free text must never get through.
 */
function parseInput(raw: unknown): BusinessInput | null {
  const i = (raw ?? {}) as BusinessInput
  const valid =
    (INDIAN_STATES as readonly string[]).includes(i.state) &&
    INDUSTRY_OPTIONS.some((o) => o.value === i.industry) &&
    (EMPLOYEE_SNAP_POINTS as readonly number[]).includes(i.employeeCount) &&
    Object.values(TURNOVER_BAND_TO_CR).includes(i.annualTurnoverCr)
  if (!valid) return null
  return {
    state: i.state,
    industry: i.industry,
    employeeCount: i.employeeCount,
    annualTurnoverCr: i.annualTurnoverCr,
    processesPersonalData: i.processesPersonalData === true,
  }
}

function generateEmailHtml(input: BusinessInput): string {
  const a = describeAssessment(getAssessmentMeta(recommendAssessment(input)))
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
    </head>
    <body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #374151; max-width: 600px; margin: 0 auto; padding: 20px;">

      <div style="background: linear-gradient(135deg, #1E40AF 0%, #3B82F6 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 24px;">ComplianceCheck</h1>
        <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0; font-size: 14px;">Your penalty report</p>
      </div>

      <div style="background: #ffffff; padding: 30px; border: 1px solid #E5E7EB; border-top: none;">
        <h2 style="color: #1F2937; margin-top: 0;">Penalties that can apply to your business</h2>

        <p style="color: #374151;">Your list is attached as a PDF. For each penalty it shows:</p>

        <ul style="color: #374151; padding-left: 20px;">
          <li>the fine the law allows, where we have confirmed it</li>
          <li>the section and a link to the official text</li>
          <li>what to do about it</li>
        </ul>

        <p style="color: #374151; font-size: 14px;">
          This is what the law allows, not a prediction. The authority decides the actual fine.
          If you already comply, these penalties do not apply to you. Checked against the law on
          ${formatReviewDate(PENALTIES_CHECKED_ON)}. General information, not legal advice.
        </p>

        <div style="background: #EFF6FF; border-radius: 8px; padding: 20px; margin: 20px 0; text-align: center;">
          <h3 style="color: #1F2937; margin-top: 0; font-size: 16px;">Do any of these apply to you?</h3>
          <a href="${SITE}${a.assessmentPath}" style="display: inline-block; background: #1E40AF; color: white; padding: 12px 24px; border-radius: 8px; text-decoration: none; font-weight: 600;">
            Start the ${a.name.replace('&', '&amp;')}
          </a>
          <p style="color: #374151; font-size: 13px; margin: 10px 0 0 0;">${a.isFree ? 'Free' : `Free score and top gaps. Full report ${formatPrice(a.pricePaise / 100)}, one-time.`}</p>
        </div>

        <div style="text-align: center; margin: 25px 0;">
          <a href="https://compliancecheck.co.in/calculators/compliance-penalty-calculator" style="color: #1E40AF; font-size: 14px;">
            Use the calculator again
          </a>
        </div>

        <div style="background: #FEF3C7; border-radius: 8px; padding: 15px; margin-top: 20px;">
          <p style="color: #92400E; margin: 0; font-size: 14px;">
            <strong>Questions?</strong> Reply to this email or contact us at
            <a href="mailto:contact@compliancecheck.co.in" style="color: #92400E;">contact@compliancecheck.co.in</a>
          </p>
        </div>
      </div>

      <div style="background: #F9FAFB; padding: 20px; border-radius: 0 0 12px 12px; text-align: center; border: 1px solid #E5E7EB; border-top: none;">
        <p style="color: #9CA3AF; margin: 0; font-size: 12px;">
          ComplianceCheck | Simplifying compliance for Indian businesses
        </p>
        <p style="color: #9CA3AF; margin: 10px 0 0 0; font-size: 12px;">
          <a href="https://compliancecheck.co.in/privacy" style="color: #6B7280; text-decoration: none;">Privacy Policy</a>
          &nbsp;|&nbsp;
          <a href="https://compliancecheck.co.in/terms" style="color: #6B7280; text-decoration: none;">Terms of Service</a>
        </p>
      </div>

      <p style="color: #9CA3AF; font-size: 11px; margin-top: 20px; text-align: center;">
        This report is for informational purposes only and does not constitute legal advice.
        Please consult a qualified compliance professional for specific guidance.
      </p>
    </body>
    </html>
  `
}

export async function POST(request: NextRequest) {
  try {
    if (!process.env.RESEND_API_KEY) {
      return NextResponse.json(
        { success: false, error: 'Email service not configured' },
        { status: 500 }
      )
    }

    const body = await request.json()
    const { email } = body

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (typeof email !== 'string' || !emailRegex.test(email)) {
      return NextResponse.json(
        { success: false, error: 'Invalid email address' },
        { status: 400 }
      )
    }

    const consent = parseConsentPayload(body)
    if (!consent) return consentRequiredResponse()

    // The PDF is built here from the form's answers. Never accept a file from
    // the request: this sends from our own domain to any address.
    const input = parseInput(body.input)
    if (!input) {
      return NextResponse.json(
        { success: false, error: 'Please run the calculator again and retry.' },
        { status: 400 }
      )
    }

    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
    const HOUR = 60 * 60_000
    if (
      !checkRateLimit(`penalty-report:ip:${ip}`, 5, HOUR) ||
      !checkRateLimit(`penalty-report:to:${email.toLowerCase()}`, 3, HOUR)
    ) {
      return NextResponse.json(
        { success: false, error: 'Too many reports sent. Please try again in an hour.' },
        { status: 429, headers: { 'Retry-After': '3600' } }
      )
    }

    const result = calculateExposure(input)

    const dateStr = new Date().toISOString().split('T')[0]

    const { data, error } = await getResendClient().emails.send({
      from: process.env.EMAIL_FROM || 'ComplianceCheck <noreply@compliancecheck.co.in>',
      to: email,
      subject: 'Penalties that can apply to your business',
      html: generateEmailHtml(input),
      attachments: [
        {
          filename: `Compliance-Penalties-${dateStr}.pdf`,
          // A data URI: the file itself is what follows the comma.
          content: generatePenaltyPDF(input, result).split(',')[1],
        },
      ],
    })

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message || 'Failed to send email' },
        { status: 500 }
      )
    }

    const supabase = getSupabase()
    if (supabase) {
      await recordAssessmentConsent(
        supabase,
        { email, consent, source: 'penalty_calculator', ip: ip === 'unknown' ? null : ip },
        ROUTE
      )
    }

    // Persist to Supabase for admin visibility — best-effort, never fails the
    // request. Awaited: an un-awaited promise can be dropped when the
    // serverless function returns. assessment_type 'penalty_exposure' is
    // accepted from migration 20261130000800 on.
    if (supabase) {
      try {
        const userId = await upsertLegacyUser(supabase, { email }, ROUTE)
        const identity = await resolveContactAndOrg(supabase, { email, state: input.state, industry: input.industry }, { route: ROUTE })
        const { error: dbErr } = await supabase.from('assessments').insert({
          user_id: userId,
          ...identity.columns,
          ...submissionMeta('penalty_exposure', body, false),
          assessment_type: 'penalty_exposure',
          status: 'completed',
          responses: {
            input,
            summary: {
              currentCount: result.current.length,
              upcomingCount: result.upcoming.length,
              highestFine: result.highest?.maxFine ?? null,
            },
            userDetails: {
              email,
              industry: input.industry,
              state: input.state,
              employeeCount: String(input.employeeCount),
            },
          },
          // No score: this tool lists legal amounts, it does not rate the business.
          overall_score: null,
          completed_at: new Date().toISOString(),
        })
        if (dbErr) throw dbErr
      } catch (dbErr) {
        void captureServerException(dbErr, { route: ROUTE, step: 'assessments_insert' })
      }
    }

    return NextResponse.json({
      success: true,
      messageId: data?.id,
    })
  } catch (err) {
    console.error('Penalty report email error:', err)
    return NextResponse.json(
      { success: false, error: 'An unexpected error occurred' },
      { status: 500 }
    )
  }
}
