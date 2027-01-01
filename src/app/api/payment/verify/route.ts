import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { isValidCheckoutSignature } from '@/lib/payment/razorpay-signature'
import { captureServerEvent, captureServerException } from '@/lib/analytics/server'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'
import type { AssessmentType } from '@/lib/constants/assessment-types'
import { normalizeIndianMobile } from '@/lib/identity/phone'
import { getAssessmentPartner, partnerEventProps } from '@/lib/partner/server'
import { normaliseEmail } from '@/lib/persistence/legacy-user'
import { findOrderEntitlement, settleOrder, type OrderEntitlement } from '@/lib/payment/settle-order'

export async function POST(request: Request) {
  try {
    const razorpaySecret = process.env.RAZORPAY_KEY_SECRET
    if (!razorpaySecret) {
      return NextResponse.json({ error: 'Payment verification not configured' }, { status: 503 })
    }
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
    }

    const body = await request.json()
    const {
      razorpay_payment_id,
      razorpay_order_id,
      razorpay_signature,
      assessmentId,
      assessmentType,
    } = body
    const email = normaliseEmail(body.email)
    // Optional WhatsApp number for report delivery; stored only when valid.
    const phone = normalizeIndianMobile(body.phone)

    if (!razorpay_payment_id || !razorpay_order_id || !razorpay_signature || !assessmentId || !assessmentType) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }

    if (!isValidCheckoutSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature, razorpaySecret)) {
      return NextResponse.json({ error: 'Invalid payment signature' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Bind the payment to the entitlement created at create-order. The HMAC only
    // proves the order/payment pair is a genuine Razorpay payment — it says
    // nothing about which assessment it was for, so the client-claimed
    // assessmentId/assessmentType must match the row this order was created for
    // or a single cheap payment could be replayed to unlock any assessment.
    let entitlement: OrderEntitlement | null
    try {
      entitlement = await findOrderEntitlement(supabase, razorpay_order_id)
    } catch (error) {
      await captureServerException(error, { route: 'payment/verify', stage: 'entitlement_lookup', order_id: razorpay_order_id })
      return NextResponse.json({ error: 'Failed to look up payment' }, { status: 500 })
    }
    if (!entitlement) {
      console.error('verify: no entitlement for order', razorpay_order_id)
      return NextResponse.json({ error: 'Unknown payment order' }, { status: 400 })
    }
    if (entitlement.assessment_id !== assessmentId || entitlement.assessment_type !== assessmentType) {
      console.error('verify: order/assessment mismatch', razorpay_order_id, assessmentId, assessmentType)
      return NextResponse.json({ error: 'Order does not match this assessment' }, { status: 400 })
    }

    // False when the Razorpay webhook already marked this paid (and counted it).
    let settled: boolean
    try {
      settled = await settleOrder(supabase, entitlement, {
        orderId: razorpay_order_id,
        paymentId: razorpay_payment_id,
        columns: { razorpay_signature, email: email ?? null, ...(phone ? { phone } : {}) },
      }, 'payment/verify')
    } catch (error) {
      await captureServerException(error, { route: 'payment/verify', stage: 'entitlement_update', order_id: razorpay_order_id })
      return NextResponse.json({ error: 'Failed to record payment' }, { status: 500 })
    }
    if (!settled) {
      return NextResponse.json({ success: true, assessmentId })
    }

    await captureServerEvent(ANALYTICS_EVENTS.PAYMENT_SUCCEEDED, email || assessmentId, {
      assessment_type: assessmentType as AssessmentType,
      assessment_id: assessmentId,
      amount_inr: Math.round((entitlement.amount_paise ?? 0) / 100),
      payment_method: 'razorpay',
      source: 'server',
      ...partnerEventProps(await getAssessmentPartner(assessmentType as AssessmentType, assessmentId, supabase)),
    })

    return NextResponse.json({ success: true, assessmentId })
  } catch (error) {
    await captureServerException(error, { route: 'payment/verify' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
