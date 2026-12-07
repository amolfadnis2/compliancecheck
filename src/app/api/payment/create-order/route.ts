import { NextResponse } from 'next/server'
import { captureServerException } from '@/lib/analytics/server'
import Razorpay from 'razorpay'
import { createClient } from '@supabase/supabase-js'
import { ASSESSMENT_PRICES, isValidAssessmentType, type AssessmentType } from '@/lib/constants/assessment-types'
import { assessmentTableFor } from '@/lib/payment/assessment-table'
import { normalizeIndianMobile } from '@/lib/identity/phone'
import { getAssessmentPartner, partnerEntitlementColumns } from '@/lib/partner/server'
import { normaliseEmail } from '@/lib/persistence/legacy-user'
import { recordOrder } from '@/lib/payment/orders'
import { parseConsentPayload, recordAssessmentConsent } from '@/lib/consent/assessment-consent'

let _razorpay: Razorpay | null = null
function getRazorpay() {
  if (!_razorpay) {
    _razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    })
  }
  return _razorpay
}

export async function POST(request: Request) {
  try {
    if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
      return NextResponse.json({ error: 'Payment not configured' }, { status: 503 })
    }
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
    }

    const body = await request.json()
    const { assessmentId, assessmentType } = body
    const email = normaliseEmail(body.email)
    // Optional WhatsApp number for report delivery; stored only when valid.
    const phone = normalizeIndianMobile(body.phone)

    if (!assessmentId || !assessmentType || !email) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }
    if (!isValidAssessmentType(assessmentType)) {
      return NextResponse.json({ error: 'Invalid assessment type' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Only charge for an assessment that actually exists in its own table —
    // never for a local_/temp_ fallback id or a made-up one.
    const { data: assessmentRow } = await supabase
      .from(assessmentTableFor(assessmentType))
      .select('id')
      .eq('id', assessmentId)
      .maybeSingle()
    if (!assessmentRow) {
      return NextResponse.json({ error: 'Assessment not found' }, { status: 404 })
    }

    // Checkout asks for consent only when no contact step preceded it (old rows
    // saved without an email). Optional here; recording never throws.
    const consent = parseConsentPayload(body)
    if (consent) {
      const ip = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || null
      await recordAssessmentConsent(supabase, { email, consent, source: assessmentType, ip }, 'payment/create-order')
    }

    // Guard: don't overwrite an existing paid/waived entitlement
    const { data: existing } = await supabase
      .from('assessment_entitlements')
      .select('status')
      .eq('assessment_id', assessmentId)
      .eq('assessment_type', assessmentType)
      .maybeSingle()

    if (existing?.status === 'paid' || existing?.status === 'waived') {
      return NextResponse.json({ alreadyPaid: true }, { status: 200 })
    }

    const amountPaise = ASSESSMENT_PRICES[assessmentType as AssessmentType].amountPaise

    const order = await getRazorpay().orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: assessmentId.slice(0, 40),
      notes: { assessmentId, assessmentType, email },
    })

    const partner = await getAssessmentPartner(assessmentType, assessmentId, supabase)
    await supabase.from('assessment_entitlements').upsert(
      {
        ...partnerEntitlementColumns(partner),
        assessment_id: assessmentId,
        assessment_type: assessmentType,
        amount_paise: amountPaise,
        status: 'initiated',
        payment_method: 'razorpay',
        razorpay_order_id: order.id,
        email,
        ...(phone ? { phone } : {}),
      },
      { onConflict: 'assessment_id,assessment_type' }
    )
    await recordOrder(supabase, {
      assessmentId, assessmentType: assessmentType as AssessmentType, amountPaise, email, partner,
      status: 'created', paymentMethod: 'razorpay', razorpayOrderId: order.id,
    }, 'payment/create-order')

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    })
  } catch (error) {
    await captureServerException(error, { route: 'payment/create-order' })
    return NextResponse.json({ error: 'Failed to create order' }, { status: 500 })
  }
}
