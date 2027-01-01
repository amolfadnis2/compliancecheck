import { describe, it, expect, vi, beforeEach } from 'vitest'

// Same chainable Supabase mock as payment-routes.test.ts.
const mock = vi.hoisted(() => {
  const state = { rows: {} as Record<string, unknown> }
  function chain(table: string) {
    const c: Record<string, unknown> = {}
    const self = () => c
    ;['select', 'eq', 'neq', 'in', 'update', 'upsert', 'insert'].forEach((m) => { c[m] = self })
    c.maybeSingle = async () => ({ data: state.rows[table] ?? null, error: null })
    c.single = c.maybeSingle
    c.then = (resolve: (v: unknown) => void) => resolve({ error: null })
    return c
  }
  // redeem_promo_code() succeeds; release_promo_code() is never reached here.
  const rpc = async () => ({ data: 'ok', error: null })
  return { state, client: { from: (table: string) => chain(table), rpc } }
})

const recordAssessmentConsent = vi.hoisted(() => vi.fn(async () => {}))

vi.mock('@supabase/supabase-js', () => ({ createClient: () => mock.client }))
vi.mock('razorpay', () => ({
  default: class {
    orders = { create: async (o: { amount: number }) => ({ id: 'order_new', amount: o.amount, currency: 'INR' }) }
  },
}))
vi.mock('@/lib/consent/assessment-consent', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/consent/assessment-consent')>()),
  recordAssessmentConsent,
}))

import { POST as createOrder } from '@/app/api/payment/create-order/route'
import { POST as redeemWaiver } from '@/app/api/payment/redeem-waiver/route'

const consent = { version: '2026-12-06', required: true, deadlineReminders: true, marketing: false }

function jsonRequest(url: string, body: unknown) {
  return new Request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '1.2.3.4' },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
  process.env.RAZORPAY_KEY_ID = 'rzp_test'
  process.env.RAZORPAY_KEY_SECRET = 'secret'
  delete process.env.NEXT_PUBLIC_POSTHOG_KEY
  mock.state.rows = { assessments: { id: 'a1' } }
  recordAssessmentConsent.mockClear()
})

describe('POST /api/payment/create-order consent', () => {
  const base = { assessmentId: 'a1', assessmentType: 'dpdp', email: 'A@B.com' }

  it('records consent with the assessment type as source when sent', async () => {
    const res = await createOrder(jsonRequest('http://localhost/api/payment/create-order', { ...base, consent }))
    expect(res.status).toBe(200)
    expect(recordAssessmentConsent).toHaveBeenCalledTimes(1)
    expect(recordAssessmentConsent).toHaveBeenCalledWith(
      mock.client,
      { email: 'a@b.com', consent, source: 'dpdp', ip: '1.2.3.4' },
      'payment/create-order'
    )
  })

  it('behaves as before without consent', async () => {
    const res = await createOrder(jsonRequest('http://localhost/api/payment/create-order', base))
    expect(res.status).toBe(200)
    expect((await res.json()).orderId).toBe('order_new')
    expect(recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('ignores consent without the required box', async () => {
    const res = await createOrder(jsonRequest('http://localhost/api/payment/create-order', {
      ...base, consent: { ...consent, required: false },
    }))
    expect(res.status).toBe(200)
    expect(recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('does not record consent for an invalid assessment type', async () => {
    const res = await createOrder(jsonRequest('http://localhost/api/payment/create-order', {
      ...base, assessmentType: 'evil_source', consent,
    }))
    expect(res.status).toBe(400)
    expect(recordAssessmentConsent).not.toHaveBeenCalled()
  })
})

describe('POST /api/payment/redeem-waiver consent', () => {
  const base = { assessmentId: 'a1', assessmentType: 'state_wise_compliance', code: 'testfree', email: 'a@b.com' }
  const promo = { id: 'p1', code: 'TESTFREE', active: true, applies_to: ['all'], max_uses: null, used_count: 0, expires_at: null }

  it('records consent with the assessment type as source when sent', async () => {
    mock.state.rows.promo_codes = promo
    const res = await redeemWaiver(jsonRequest('http://localhost/api/payment/redeem-waiver', { ...base, consent }))
    expect(res.status).toBe(200)
    expect(recordAssessmentConsent).toHaveBeenCalledWith(
      mock.client,
      { email: 'a@b.com', consent, source: 'state_wise_compliance', ip: '1.2.3.4' },
      'payment/redeem-waiver'
    )
  })

  it('behaves as before without consent', async () => {
    mock.state.rows.promo_codes = promo
    const res = await redeemWaiver(jsonRequest('http://localhost/api/payment/redeem-waiver', base))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ success: true, assessmentId: 'a1' })
    expect(recordAssessmentConsent).not.toHaveBeenCalled()
  })
})
