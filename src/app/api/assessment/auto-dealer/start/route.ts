import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { resolvePartnerSubmission } from '@/lib/partner/persist-preparer'
import { captureServerException } from '@/lib/analytics/server'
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
    const body = await request.json() as Record<string, unknown>

    const assessmentId = crypto.randomUUID()

    // Partner mode (CA/CS/lawyer filling in for a client): branding snapshot.
    // Usually self here — the partner's own contact is asked after phase 6
    // and /contact resolves partner mode again then.
    const partner = await resolvePartnerSubmission(getSupabase(), body)

    // Contact details are asked after phase 6 (/contact saves them, with the
    // contact + organization). No contact / organization is created here: an
    // organization from the industry alone would be an orphan without a name.
    const { error: insertError } = await getSupabase()
      .from('auto_dealer_assessments')
      .insert({
        id: assessmentId,
        ...partner.columns,
        ...submissionMeta(ASSESSMENT_TYPES.AUTO_DEALER, body, !!partner.preparedBy),
        user_email: null,
        email_verified: false,
        full_name: null,
        phone: null,
        company_name: null,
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
