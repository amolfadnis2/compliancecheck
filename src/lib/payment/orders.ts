/**
 * orders / order_items / GST invoice numbers (migration 20261130000900).
 *
 * The paywall is still assessment_entitlements: these helpers record the
 * commercial side next to it and must never block or fail a payment, so
 * every function catches and reports its own errors. Server-only.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { captureServerException } from '@/lib/analytics/server'
import type { AssessmentType } from '@/lib/constants/assessment-types'
import { resolveContactAndOrg } from '@/lib/persistence/identity'
import { assessmentTableFor } from './assessment-table'
import type { AssessmentPartner } from '@/lib/partner/server'

type Db = SupabaseClient<any, any, any> // eslint-disable-line @typescript-eslint/no-explicit-any

interface OrderInput {
  assessmentId: string
  assessmentType: AssessmentType
  amountPaise: number
  email: string | null
  partner: AssessmentPartner
  status: 'created' | 'waived'
  paymentMethod: 'razorpay' | 'waiver'
  razorpayOrderId?: string
  promoCode?: string
}

/**
 * Create (or find) the order for a checkout and link the entitlement to it.
 * Returns the order id, or null if anything failed (reported, not thrown).
 */
export async function recordOrder(db: Db, input: OrderInput, route: string): Promise<string | null> {
  try {
    // The buyer (contact) is whoever pays; the organization is the assessed business.
    const buyer = await resolveContactAndOrg(db, { email: input.email }, { route })
    const { data: assessment } = await db
      .from(assessmentTableFor(input.assessmentType))
      .select('organization_id')
      .eq('id', input.assessmentId)
      .maybeSingle()
    const organizationId = (assessment?.organization_id as string | null | undefined) ?? null

    const row = {
      contact_id: buyer.contactId,
      organization_id: organizationId,
      preparer_id: input.partner.preparerId,
      submission_mode: input.partner.submissionMode,
      status: input.status,
      payment_method: input.paymentMethod,
      amount_paise: input.amountPaise,
      razorpay_order_id: input.razorpayOrderId ?? null,
      promo_code: input.promoCode ?? null,
      ...(input.status === 'waived' ? { paid_at: new Date().toISOString() } : {}),
    }
    const { data: order, error } = input.razorpayOrderId
      ? await db.from('orders').upsert(row, { onConflict: 'razorpay_order_id' }).select('id').single()
      : await db.from('orders').insert(row).select('id').single()
    if (error) throw error
    const orderId = order.id as string

    const { error: itemError } = await db.from('order_items').upsert(
      { order_id: orderId, assessment_type: input.assessmentType, assessment_ref: input.assessmentId, unit_price_paise: input.amountPaise },
      { onConflict: 'order_id,assessment_type,assessment_ref', ignoreDuplicates: true }
    )
    if (itemError) throw itemError

    const { error: linkError } = await db
      .from('assessment_entitlements')
      .update({ order_id: orderId, contact_id: buyer.contactId, organization_id: organizationId })
      .eq('assessment_id', input.assessmentId)
      .eq('assessment_type', input.assessmentType)
    if (linkError) throw linkError
    return orderId
  } catch (error) {
    void captureServerException(error, { route, step: 'record_order' })
    return null
  }
}

/** Razorpay payment confirmed (verify or webhook): mark paid and assign the GST invoice number. */
export async function markOrderPaid(db: Db, razorpayOrderId: string, razorpayPaymentId: string | null, route: string): Promise<void> {
  try {
    const { data: order, error } = await db
      .from('orders')
      .update({ status: 'paid', razorpay_payment_id: razorpayPaymentId, paid_at: new Date().toISOString() })
      .eq('razorpay_order_id', razorpayOrderId)
      .neq('status', 'paid')
      .select('id')
      .maybeSingle()
    if (error) throw error
    const orderId = (order?.id as string | undefined) ??
      ((await db.from('orders').select('id').eq('razorpay_order_id', razorpayOrderId).maybeSingle()).data?.id as string | undefined)
    if (!orderId) return
    const { error: invoiceError } = await db.rpc('assign_invoice_number', { p_order_id: orderId })
    if (invoiceError) throw invoiceError
  } catch (error) {
    void captureServerException(error, { route, step: 'mark_order_paid' })
  }
}

export async function markOrderFailed(db: Db, razorpayOrderId: string, route: string): Promise<void> {
  try {
    const { error } = await db.from('orders').update({ status: 'failed' }).eq('razorpay_order_id', razorpayOrderId).eq('status', 'created')
    if (error) throw error
  } catch (error) {
    void captureServerException(error, { route, step: 'mark_order_failed' })
  }
}
