import { describe, it, expect, vi, beforeEach } from 'vitest'
import crypto from 'crypto'

// Small in-memory Supabase: filters, insert / update / upsert really apply, so
// these tests exercise the whole create-order -> verify / webhook sequence.
const h = vi.hoisted(() => {
  type Row = Record<string, unknown>
  const db: Record<string, Row[]> = {}
  const state = { events: [] as { event: string; props: Row }[], errors: [] as string[], orders: 0, beforeUpdate: null as null | (() => Promise<void>) }
  let ids = 0
  function from(table: string) {
    const filters: ((r: Row) => boolean)[] = []
    let op = 'select'
    let values: Row = {}
    let conflict: string[] = []
    const rows = () => (db[table] ??= [])
    async function run(): Promise<Row[]> {
      const add = () => {
        const row = { id: `${table}-${++ids}`, ...values }
        rows().push(row)
        return [row]
      }
      if (op === 'insert') return add()
      if (op === 'upsert') {
        const found = rows().find((r) => conflict.every((k) => r[k] === values[k]))
        return found ? [Object.assign(found, values)] : add()
      }
      if (op === 'update' && table === 'assessment_entitlements') await state.beforeUpdate?.()
      const matched = rows().filter((r) => filters.every((f) => f(r)))
      if (op === 'update') matched.forEach((r) => Object.assign(r, values))
      return matched.map((r) => ({ ...r }))
    }
    const one = async () => ({ data: (await run())[0] ?? null, error: null })
    const q = {
      select: () => q,
      eq: (c: string, v: unknown) => { filters.push((r) => r[c] === v); return q },
      neq: (c: string, v: unknown) => { filters.push((r) => r[c] !== v); return q },
      insert: (v: Row) => { op = 'insert'; values = v; return q },
      update: (v: Row) => { op = 'update'; values = v; return q },
      upsert: (v: Row, o: { onConflict: string }) => { op = 'upsert'; values = v; conflict = o.onConflict.split(','); return q },
      single: one,
      maybeSingle: one,
      then: (resolve: (v: unknown) => void, reject: (e: unknown) => void) => run().then((data) => resolve({ data, error: null }), reject),
    }
    return q
  }
  return { db, state, client: { from, rpc: async () => ({ data: null, error: null }) } }
})

vi.mock('@supabase/supabase-js', () => ({ createClient: () => h.client }))
vi.mock('razorpay', () => ({
  default: class { orders = { create: async (o: { amount: number }) => ({ id: `order_${++h.state.orders}`, amount: o.amount, currency: 'INR' }) } },
}))
vi.mock('@/lib/persistence/identity', () => ({ resolveContactAndOrg: async () => ({ contactId: null, organizationId: null, columns: {} }) }))
vi.mock('@/lib/analytics/server', () => ({
  captureServerEvent: async (event: string, _id: string, props: Record<string, unknown>) => { h.state.events.push({ event, props }) },
  captureServerException: async (e: Error) => { h.state.errors.push(e.message) },
}))

import { POST as createOrder } from '@/app/api/payment/create-order/route'
import { POST as verify } from '@/app/api/payment/verify/route'
import { POST as webhook } from '@/app/api/payment/webhook/route'

const buyer = { assessmentId: 'a1', assessmentType: 'statutory_health', email: 'buyer@example.com' }
const hmac = (secret: string, data: string) => crypto.createHmac('sha256', secret).update(data).digest('hex')
const request = (body: string, headers: Record<string, string> = {}) =>
  new Request('http://localhost/api/payment', { method: 'POST', body, headers })

const checkout = async (): Promise<string> => (await (await createOrder(request(JSON.stringify(buyer)))).json()).orderId
const payInBrowser = (orderId: string, claim: Record<string, string> = {}) =>
  verify(request(JSON.stringify({
    ...buyer,
    razorpay_order_id: orderId,
    razorpay_payment_id: `pay_${orderId}`,
    razorpay_signature: hmac('key_secret', `${orderId}|pay_${orderId}`),
    ...claim,
  })))
const razorpayCalls = (orderId: string, event = 'payment.captured') => {
  const body = JSON.stringify({ event, payload: { payment: { entity: { id: `pay_${orderId}`, order_id: orderId } } } })
  return webhook(request(body, { 'x-razorpay-signature': hmac('hook_secret', body) }))
}
const entitlement = () => h.db.assessment_entitlements[0]
const orderStatus = (id: string) => h.db.orders.find((o) => o.razorpay_order_id === id)?.status
const sales = () => h.state.events.filter((e) => e.event === 'payment_succeeded')

beforeEach(() => {
  for (const table of Object.keys(h.db)) delete h.db[table]
  h.db.assessments = [{ id: 'a1' }]
  Object.assign(h.state, { events: [], errors: [], orders: 0, beforeUpdate: null })
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'http://localhost')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'service-role')
  vi.stubEnv('RAZORPAY_KEY_ID', 'key_id')
  vi.stubEnv('RAZORPAY_KEY_SECRET', 'key_secret')
  vi.stubEnv('RAZORPAY_WEBHOOK_SECRET', 'hook_secret')
})

describe('paying an order that a second checkout replaced', () => {
  it('unlocks the report through verify', async () => {
    const first = await checkout()
    await checkout()
    expect((await payInBrowser(first)).status).toBe(200)
    expect(entitlement()).toMatchObject({ status: 'paid', razorpay_order_id: first, razorpay_payment_id: `pay_${first}` })
    expect(orderStatus(first)).toBe('paid')
    expect(sales()).toHaveLength(1)
  })

  it('unlocks the report through the webhook', async () => {
    const first = await checkout()
    await checkout()
    expect((await razorpayCalls(first)).status).toBe(200)
    expect(entitlement()).toMatchObject({ status: 'paid', razorpay_order_id: first })
    expect(sales()).toHaveLength(1)
  })

  it('still refuses to unlock a different assessment with it', async () => {
    const first = await checkout()
    await checkout()
    expect((await payInBrowser(first, { assessmentId: 'a2' })).status).toBe(400)
    expect(entitlement().status).toBe('initiated')
  })

  it('does not fail the newer checkout when the older payment fails', async () => {
    const first = await checkout()
    await checkout()
    await razorpayCalls(first, 'payment.failed')
    expect(entitlement().status).toBe('initiated')
    expect(orderStatus(first)).toBe('failed')
  })

  it.each([
    ['webhook', razorpayCalls],
    ['verify', payInBrowser],
  ])('records and reports a second real payment for one report (%s)', async (_name, pay) => {
    const first = await checkout()
    const second = await checkout()
    await payInBrowser(second)
    expect((await pay(first)).status).toBe(200)
    expect(entitlement()).toMatchObject({ status: 'paid', razorpay_order_id: second })
    expect(orderStatus(first)).toBe('paid')
    expect(h.state.errors.join()).toMatch(/paid twice/i)
    expect(sales()).toHaveLength(1)
  })
})

describe('verify and webhook arriving together', () => {
  it('counts the sale once', async () => {
    const order = await checkout()
    // Hold both updates until each route has already read "initiated".
    let waiting = 0
    let open: () => void = () => {}
    const bothRead = new Promise<void>((resolve) => { open = resolve })
    h.state.beforeUpdate = async () => {
      if (++waiting === 2) open()
      await bothRead
    }
    const [a, b] = await Promise.all([payInBrowser(order), razorpayCalls(order)])
    expect([a.status, b.status]).toEqual([200, 200])
    expect(entitlement().status).toBe('paid')
    expect(sales()).toHaveLength(1)
  })
})
