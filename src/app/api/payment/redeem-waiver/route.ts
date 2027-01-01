import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { ASSESSMENT_PRICES, isValidAssessmentType, type AssessmentType } from '@/lib/constants/assessment-types'
import { assessmentTableFor } from '@/lib/payment/assessment-table'
import { captureServerEvent, captureServerException } from '@/lib/analytics/server'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'
import { normalizeIndianMobile } from '@/lib/identity/phone'
import { getAssessmentPartner, partnerEntitlementColumns, partnerEventProps } from '@/lib/partner/server'
import { normaliseEmail } from '@/lib/persistence/legacy-user'
import { recordOrder } from '@/lib/payment/orders'
import { parseConsentPayload, recordAssessmentConsent } from '@/lib/consent/assessment-consent'

// redeem_promo_code() refusal -> message shown under the promo box.
const PROMO_REFUSALS: Record<string, string> = {
  invalid: 'Invalid or inactive promo code',
  expired: 'Promo code has expired',
  exhausted: 'Promo code usage limit reached',
  wrong_type: 'Promo code is not valid for this assessment',
}

export async function POST(request: Request) {
  try {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
      return NextResponse.json({ error: 'Database not configured' }, { status: 503 })
    }

    const body = await request.json()
    const { assessmentId, assessmentType, code } = body
    const email = normaliseEmail(body.email)
    // Optional WhatsApp number for report delivery; stored only when valid.
    const phone = normalizeIndianMobile(body.phone)

    if (!assessmentId || !assessmentType || !code || !email) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 })
    }
    if (!isValidAssessmentType(assessmentType)) {
      return NextResponse.json({ error: 'Invalid assessment type' }, { status: 400 })
    }

    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    const normalizedCode = (code as string).toUpperCase().trim()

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
      await recordAssessmentConsent(supabase, { email, consent, source: assessmentType, ip }, 'payment/redeem-waiver')
    }

    // Already unlocked: don't burn a use or overwrite a real payment with a waiver.
    const { data: existing } = await supabase
      .from('assessment_entitlements')
      .select('status')
      .eq('assessment_id', assessmentId)
      .eq('assessment_type', assessmentType)
      .maybeSingle()
    if (existing?.status === 'paid' || existing?.status === 'waived') {
      return NextResponse.json({ success: true, assessmentId, alreadyPaid: true })
    }

    // Check the code and count the use in one locked transaction, so two
    // requests can never both spend the last use (and the audit row is
    // written with it). promo_codes is service-role only.
    const { data: redeemStatus, error: redeemError } = await supabase.rpc('redeem_promo_code', {
      p_code: normalizedCode,
      p_assessment_id: assessmentId,
      p_assessment_type: assessmentType,
      p_email: email,
    })
    if (redeemError) {
      await captureServerException(redeemError, { route: 'payment/redeem-waiver', stage: 'redeem_promo_code' })
      return NextResponse.json({ error: 'Failed to apply promo code' }, { status: 500 })
    }
    if (redeemStatus !== 'ok') {
      const message = PROMO_REFUSALS[redeemStatus as string] ?? PROMO_REFUSALS.invalid
      return NextResponse.json({ error: message }, { status: 400 })
    }

    const partner = await getAssessmentPartner(assessmentType as AssessmentType, assessmentId, supabase)
    const { error: entitlementError } = await supabase
      .from('assessment_entitlements')
      .upsert(
        {
          ...partnerEntitlementColumns(partner),
          assessment_id: assessmentId,
          assessment_type: assessmentType,
          amount_paise: 0,
          status: 'waived',
          payment_method: 'waiver',
          promo_code: normalizedCode,
          email,
          ...(phone ? { phone } : {}),
          paid_at: new Date().toISOString(),
        },
        { onConflict: 'assessment_id,assessment_type' }
      )

    if (entitlementError) {
      await captureServerException(entitlementError, { route: 'payment/redeem-waiver', stage: 'entitlement_upsert' })
      // Give the use back so the buyer can try again with the same code.
      const { error: releaseError } = await supabase.rpc('release_promo_code', {
        p_code: normalizedCode,
        p_assessment_id: assessmentId,
      })
      if (releaseError) {
        await captureServerException(releaseError, { route: 'payment/redeem-waiver', stage: 'release_promo_code' })
      }
      return NextResponse.json({ error: 'Failed to apply promo code' }, { status: 500 })
    }

    await recordOrder(supabase, {
      assessmentId, assessmentType: assessmentType as AssessmentType, amountPaise: 0, email, partner,
      status: 'waived', paymentMethod: 'waiver', promoCode: normalizedCode,
    }, 'payment/redeem-waiver')

    await captureServerEvent(ANALYTICS_EVENTS.PAYMENT_SUCCEEDED, email, {
      assessment_type: assessmentType as AssessmentType,
      assessment_id: assessmentId,
      // Nothing was charged; list_price_inr keeps the value given away.
      amount_inr: 0,
      list_price_inr: Math.round(ASSESSMENT_PRICES[assessmentType as AssessmentType].amountPaise / 100),
      payment_method: 'waiver',
      source: 'server',
      ...partnerEventProps(partner),
    })

    return NextResponse.json({ success: true, assessmentId })
  } catch (error) {
    await captureServerException(error, { route: 'payment/redeem-waiver' })
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
