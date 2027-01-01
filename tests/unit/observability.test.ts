import { readFileSync } from 'fs'
import path from 'path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { maskPersonalText } from '@/lib/analytics/replay-mask'
import { serverDistinctId, captureServerEvent, captureServerException } from '@/lib/analytics/server'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'

describe('maskPersonalText (session replay)', () => {
  // PostHog runs maskTextFn only on text matched by maskTextSelector; without
  // the selector nothing was masked.
  it('is switched on for all page text', () => {
    const provider = readFileSync(path.resolve(__dirname, '../../src/components/providers/posthog-provider.tsx'), 'utf8')
    expect(provider).toMatch(/maskTextSelector: '\*',\s+maskTextFn: maskPersonalText/)
  })

  it('masks emails, keeping length', () => {
    expect(maskPersonalText('Report sent to Priya.S@acme.co.in')).toBe('Report sent to ' + '*'.repeat(18))
  })

  it.each(['9876543210', '+91 98765 43210', '919876543210', '+91-9876543210'])('masks Indian mobile %s', (phone) => {
    expect(maskPersonalText(`Call ${phone} now`)).toBe(`Call ${'*'.repeat(phone.length)} now`)
  })

  it('leaves ordinary text, scores, rupee amounts and years alone', () => {
    const text = 'Score 72% · ₹2,499 · 1,234 employees · FY 2026-27 · Section 12(3)'
    expect(maskPersonalText(text)).toBe(text)
  })
})

describe('serverDistinctId', () => {
  it('lower-cases and trims emails so browser and server ids match', () => {
    expect(serverDistinctId('  Buyer@Example.COM ')).toBe('buyer@example.com')
  })
  it('passes non-email ids through', () => {
    expect(serverDistinctId('3f2a-assessment')).toBe('3f2a-assessment')
  })
})

describe('server capture', () => {
  const fetchMock = vi.fn()
  beforeEach(() => {
    fetchMock.mockReset().mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_KEY', 'phc_test')
    vi.stubEnv('NEXT_PUBLIC_POSTHOG_HOST', '')
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const body = () => JSON.parse(fetchMock.mock.calls[0][1].body)

  it('sends payment_succeeded to us.i.posthog.com with a normalised email id and revenue', async () => {
    await captureServerEvent(ANALYTICS_EVENTS.PAYMENT_SUCCEEDED, 'Buyer@Example.com', {
      assessment_type: 'dpdp',
      assessment_id: 'a1',
      amount_inr: 2499,
      payment_method: 'razorpay',
      source: 'server',
    })
    expect(fetchMock.mock.calls[0][0]).toBe('https://us.i.posthog.com/capture/')
    expect(body().distinct_id).toBe('buyer@example.com')
    expect(body().properties.revenue).toBe(2499)
  })

  it('sends $exception with an exception list and no person profile', async () => {
    await captureServerException(new TypeError('boom'), { route: 'payment/webhook', order_id: 'order_1' })
    const b = body()
    expect(b.event).toBe('$exception')
    expect(b.properties.$process_person_profile).toBe(false)
    expect(b.properties.$exception_list[0]).toMatchObject({ type: 'TypeError', value: 'boom' })
    expect(b.properties.order_id).toBe('order_1')
  })

  it('handles non-Error values (e.g. Supabase error objects) and never throws', async () => {
    fetchMock.mockRejectedValue(new Error('network down'))
    await expect(captureServerException({ message: 'duplicate key' }, { route: 'payment/verify' })).resolves.toBeUndefined()
  })
})
