/**
 * Settling a Razorpay order, shared by /api/payment/verify and the webhook.
 *
 * assessment_entitlements has one row per assessment and holds only the latest
 * order id: a second checkout replaces the first. The first order can still be
 * paid (e.g. a UPI request approved late), so an order that is not on the
 * entitlement is looked up in `orders`, which keeps every one. Server-only.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { captureServerException } from '@/lib/analytics/server'
import { markOrderPaid } from './orders'

type Db = SupabaseClient<any, any, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export interface OrderEntitlement {
  assessment_id: string
  assessment_type: string
  status: string
  amount_paise: number | null
  email: string | null
  razorpay_order_id: string | null
  /** orders.id, set only when a newer checkout replaced this order. */
  replacedOrderId?: string
}

const COLUMNS = 'assessment_id, assessment_type, status, amount_paise, email, razorpay_order_id'

/** The entitlement a Razorpay order pays for, or null when the order is not ours. Throws on a database error. */
export async function findOrderEntitlement(db: Db, razorpayOrderId: string): Promise<OrderEntitlement | null> {
  const current = await db
    .from('assessment_entitlements')
    .select(COLUMNS)
    .eq('razorpay_order_id', razorpayOrderId)
    .maybeSingle()
  if (current.error) throw current.error
  if (current.data) return current.data as OrderEntitlement

  const order = await db.from('orders').select('id, amount_paise').eq('razorpay_order_id', razorpayOrderId).maybeSingle()
  if (order.error) throw order.error
  if (!order.data) return null

  const item = await db.from('order_items').select('assessment_type, assessment_ref').eq('order_id', order.data.id).maybeSingle()
  if (item.error) throw item.error
  if (!item.data) return null

  const replaced = await db
    .from('assessment_entitlements')
    .select(COLUMNS)
    .eq('assessment_id', item.data.assessment_ref)
    .eq('assessment_type', item.data.assessment_type)
    .maybeSingle()
  if (replaced.error) throw replaced.error
  if (!replaced.data) return null
  // The amount is what this order charged, not what the newer one would.
  return { ...(replaced.data as OrderEntitlement), amount_paise: order.data.amount_paise, replacedOrderId: order.data.id }
}

/**
 * Unlock the report for a confirmed payment. Returns true only for the one call
 * that changed the row, so the sale is counted once when verify and the webhook
 * run together. Throws on a database error.
 */
export async function settleOrder(
  db: Db,
  entitlement: OrderEntitlement,
  payment: { orderId: string; paymentId: string | null; columns?: Record<string, unknown> },
  route: string
): Promise<boolean> {
  if (entitlement.status === 'paid') {
    // Already unlocked by another order: real money came in twice.
    if (entitlement.replacedOrderId) {
      await markOrderPaid(db, payment.orderId, payment.paymentId, route)
      await captureServerException(new Error('Report paid twice: refund the extra order'), { route, order_id: payment.orderId })
    }
    return false
  }

  const { data, error } = await db
    .from('assessment_entitlements')
    .update({
      ...payment.columns,
      status: 'paid',
      payment_method: 'razorpay',
      razorpay_payment_id: payment.paymentId,
      paid_at: new Date().toISOString(),
      ...(entitlement.replacedOrderId
        ? { razorpay_order_id: payment.orderId, order_id: entitlement.replacedOrderId, amount_paise: entitlement.amount_paise }
        : {}),
    })
    .eq('assessment_id', entitlement.assessment_id)
    .eq('assessment_type', entitlement.assessment_type)
    .neq('status', 'paid')
    .select('assessment_id')
  if (error) throw error
  if (!data?.length) return false

  await markOrderPaid(db, payment.orderId, payment.paymentId, route)
  return true
}
