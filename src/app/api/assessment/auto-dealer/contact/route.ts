import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { resolvePartnerSubmission } from '@/lib/partner/persist-preparer'
import { captureServerException } from '@/lib/analytics/server'
import { checkRateLimit } from '@/lib/rate-limit'
import { resolveContactAndOrg } from '@/lib/persistence/identity'
import { recordFromRow } from '@/lib/persistence/answers-findings'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { normalizeContact, validateContactDetails, type ContactDetails } from '@/lib/assessments/contact-details'
import {
  consentRequiredResponse,
  parseConsentPayload,
  recordAssessmentConsent,
} from '@/lib/consent/assessment-consent'
import type { GapItem } from '@/types/auto-dealer'

const ROUTE = 'assessment/auto-dealer/contact'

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

const str = (v: unknown) => (typeof v === 'string' ? v : '')
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Auto Dealer's row is created by /start before the questions (CLAUDE.md §14),
 * so the contact details and consent asked after phase 6 are saved here.
 */
export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || null
    if (!checkRateLimit(`submit:${ip ?? 'unknown'}`, 10, 60_000)) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429, headers: { 'Retry-After': '60' } })
    }
    const body = (await request.json()) as Record<string, unknown>

    // Required consent box must be ticked — checked before any DB write
    const consent = parseConsentPayload(body)
    if (!consent) return consentRequiredResponse()

    const assessmentId = str(body.assessmentId)
    if (!assessmentId) {
      return NextResponse.json({ success: false, error: 'assessmentId is required' }, { status: 400 })
    }
    // Not a UUID: no such row (and no Postgres "invalid uuid" error to capture)
    if (!UUID_RE.test(assessmentId)) {
      return NextResponse.json({ success: false, error: 'Assessment not found' }, { status: 404 })
    }

    const raw = (body.contact && typeof body.contact === 'object' ? body.contact : {}) as Record<string, unknown>
    const given: ContactDetails = {
      fullName: str(raw.fullName),
      email: str(raw.email),
      phone: str(raw.phone),
      companyName: str(raw.companyName),
    }
    // Partner firm details are checked in the browser (partner-store); here only the contact itself.
    const errors = validateContactDetails(given, { isPartner: false, consentGiven: true })
    if (Object.keys(errors).length > 0) {
      return NextResponse.json({ success: false, error: 'invalid_contact', errors }, { status: 400 })
    }
    const contact = normalizeContact(given)

    // Supabase unconfigured (local dev): nothing to save, never a 500 (§11)
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ success: true, savedToDb: false })
    }

    const supabase = getSupabase()

    const { data: row, error: fetchError } = await supabase
      .from('auto_dealer_assessments')
      .select('id, user_email, responses, gap_analysis, organization_id, question_set_version')
      .eq('id', assessmentId)
      .maybeSingle()

    if (fetchError) {
      void captureServerException(fetchError, { route: ROUTE, step: 'fetch' })
      return NextResponse.json({ success: false, error: 'Failed to save your details' }, { status: 500 })
    }
    if (!row) {
      return NextResponse.json({ success: false, error: 'Assessment not found' }, { status: 404 })
    }

    const existingEmail = typeof row.user_email === 'string' ? row.user_email.trim().toLowerCase() : ''
    if (existingEmail && existingEmail !== contact.email) {
      return NextResponse.json({ success: false, error: 'contact_already_set' }, { status: 409 })
    }

    // Partner mode (CA/CS/lawyer filling in for a client): branding snapshot
    const partner = await resolvePartnerSubmission(supabase, body)
    // Contact + organization (dual-write alongside the row's own columns)
    const identity = await resolveContactAndOrg(
      supabase,
      {
        email: contact.email,
        fullName: contact.fullName,
        phone: contact.phone,
        companyName: contact.companyName,
        industry: 'Automotive dealership',
      },
      { route: ROUTE, asPartner: !!partner.preparedBy, preparerId: partner.preparerId }
    )

    const update: Record<string, unknown> = {
      ...partner.columns,
      ...identity.columns,
      // /start ran before partner details were known
      ...(partner.preparedBy ? { channel: 'partner' } : {}),
      user_email: contact.email,
      full_name: contact.fullName,
      phone: contact.phone,
      company_name: contact.companyName,
    }

    // Only while user_email is still what we read: a contact saved by another
    // request in between is never overwritten
    const base = supabase.from('auto_dealer_assessments').update(update).eq('id', assessmentId)
    const guarded = row.user_email == null ? base.is('user_email', null) : base.eq('user_email', row.user_email)
    const { data: updated, error: updateError } = await guarded.select('id')

    if (updateError) {
      void captureServerException(updateError, { route: ROUTE, step: 'update' })
      return NextResponse.json({ success: false, error: 'Failed to save your details' }, { status: 500 })
    }
    if (!Array.isArray(updated) || updated.length === 0) {
      return NextResponse.json({ success: false, error: 'contact_already_set' }, { status: 409 })
    }

    // The phase saves wrote findings before the organization existed: refresh them.
    if (identity.organizationId && identity.organizationId !== row.organization_id) {
      const gaps: GapItem[] = Array.isArray(row.gap_analysis) ? (row.gap_analysis as GapItem[]) : []
      await recordFromRow(
        supabase,
        {
          id: assessmentId,
          responses: row.responses ?? {},
          organization_id: identity.organizationId,
          question_set_version: row.question_set_version ?? null,
        },
        {
          table: 'auto_dealer_assessments',
          type: ASSESSMENT_TYPES.AUTO_DEALER,
          route: ROUTE,
          findings: gaps.map((g) => ({ questionId: g.questionId, severity: g.severity, title: g.title, category: g.phaseName })),
        }
      )
    }

    await recordAssessmentConsent(
      supabase,
      { email: contact.email, consent, source: ASSESSMENT_TYPES.AUTO_DEALER, ip },
      ROUTE
    )

    return NextResponse.json({ success: true, preparerId: partner.preparerId })
  } catch (err) {
    void captureServerException(err, { route: ROUTE, step: 'unhandled' })
    return NextResponse.json({ success: false, error: 'Internal server error' }, { status: 500 })
  }
}
