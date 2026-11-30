import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { resolvePartnerSubmission } from '@/lib/partner/persist-preparer'
import { captureServerException } from '@/lib/analytics/server'
import { resolveContactAndOrg } from '@/lib/persistence/identity'
import { submissionMeta } from '@/lib/persistence/acquisition'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const ROUTE = 'assessment/auto-dealer/start'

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
      fullName?: string
      email?: string
      phone?: string
      companyName?: string
    }

    const { fullName, email, phone, companyName } = body

    if (!email || !fullName || !phone || !companyName) {
      return NextResponse.json({ success: false, error: 'fullName, email, phone and companyName are required' }, { status: 400 })
    }

    // Basic email validation
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Invalid email address' }, { status: 400 })
    }

    const assessmentId = crypto.randomUUID()

    // Partner mode (CA/CS/lawyer filling in for a client): branding snapshot
    const partner = await resolvePartnerSubmission(getSupabase(), body)
    // Contact + organization (dual-write alongside users/companies)
    const identity = await resolveContactAndOrg(getSupabase(), { email, fullName, phone, companyName, industry: 'Automotive dealership' }, { route: ROUTE, asPartner: !!partner.preparedBy, preparerId: partner.preparerId })

    const { error: insertError } = await getSupabase()
      .from('auto_dealer_assessments')
      .insert({
        id: assessmentId,
        ...partner.columns,
        ...identity.columns,
        ...submissionMeta(ASSESSMENT_TYPES.AUTO_DEALER, body, !!partner.preparedBy),
        user_email: email.toLowerCase().trim(),
        email_verified: false,
        full_name: fullName.trim(),
        phone: phone.trim(),
        company_name: companyName.trim(),
        responses: {},
        payment_status: 'pending',
        labour_regime: 'new',
      })

    if (insertError) {
      void captureServerException(insertError, { route: ROUTE, step: 'insert' })
      // Return a fallback ID so the client can continue without DB
      const fallbackId = crypto.randomUUID()
      return NextResponse.json({ assessmentId: fallbackId, savedToDb: false })
    }

    return NextResponse.json({ assessmentId, savedToDb: true, preparerId: partner.preparerId })
  } catch (err) {
    void captureServerException(err, { route: ROUTE, step: 'unhandled' })
    // Return fallback so the client is never blocked
    return NextResponse.json({ assessmentId: crypto.randomUUID(), savedToDb: false })
  }
}
