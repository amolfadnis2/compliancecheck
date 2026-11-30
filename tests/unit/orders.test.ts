import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/analytics/server', () => ({ captureServerException: vi.fn(async () => {}) }))

import { markOrderPaid, recordOrder } from '@/lib/payment/orders'
import { captureServerException } from '@/lib/analytics/server'

describe('payment order helpers', () => {
  it('markOrderPaid marks the order paid and assigns an invoice number', async () => {
    const rpc = vi.fn(async () => ({ data: 'CC/26-27/000001', error: null }))
    const update = vi.fn(() => ({
      eq: () => ({ neq: () => ({ select: () => ({ maybeSingle: async () => ({ data: { id: 'o1' }, error: null }) }) }) }),
    }))
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = { from: () => ({ update }), rpc } as any
    await markOrderPaid(db, 'order_rzp', 'pay_1', 'test')
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: 'paid', razorpay_payment_id: 'pay_1' }))
    expect(rpc).toHaveBeenCalledWith('assign_invoice_number', { p_order_id: 'o1' })
  })

  it('never throws, so a database problem cannot fail a payment', async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const broken = { from: () => { throw new Error('down') }, rpc: () => { throw new Error('down') } } as any
    await expect(markOrderPaid(broken, 'x', null, 'test')).resolves.toBeUndefined()
    await expect(
      recordOrder(broken, {
        assessmentId: 'a', assessmentType: 'dpdp', amountPaise: 249900, email: 'a@b.co',
        partner: { preparedBy: null, preparerId: null, submissionMode: 'self' },
        status: 'created', paymentMethod: 'razorpay', razorpayOrderId: 'order_1',
      }, 'test')
    ).resolves.toBeNull()
    expect(captureServerException).toHaveBeenCalled()
  })
})
