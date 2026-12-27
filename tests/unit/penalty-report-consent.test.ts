import { describe, it, expect, vi, beforeEach } from 'vitest'
import { calculateExposure } from '@/lib/calculators/penalty-exposure/calculator'

const mock = vi.hoisted(() => {
  const state = { inserted: [] as Array<{ table: string; row: Record<string, unknown> }> }
  const client = {
    from: (table: string) => {
      if (table === 'users') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }),
          insert: () => ({ select: () => ({ single: async () => ({ data: { id: 'user-1' }, error: null }) }) }),
        }
      }
      return {
        insert: async (row: Record<string, unknown>) => {
          state.inserted.push({ table, row })
          return { error: null }
        },
      }
    },
  }
  return {
    state,
    client,
    send: vi.fn(async () => ({ data: { id: 'msg-1' }, error: null })),
    recordAssessmentConsent: vi.fn(async () => {}),
  }
})

vi.mock('@supabase/supabase-js', () => ({ createClient: () => mock.client }))
vi.mock('resend', () => ({
  Resend: class {
    emails = { send: mock.send }
  },
}))
vi.mock('@/lib/persistence/identity', () => ({
  resolveContactAndOrg: async () => ({ columns: {} }),
}))
vi.mock('@/lib/consent/assessment-consent', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/consent/assessment-consent')>()
  return { ...actual, recordAssessmentConsent: mock.recordAssessmentConsent }
})

import { POST } from '@/app/api/calculators/penalty-report/route'

function post(body: unknown, ip = '203.0.113.7') {
  return POST(
    new Request('http://localhost/api/calculators/penalty-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': `${ip}, 10.0.0.1` },
      body: JSON.stringify(body),
    }) as never
  )
}

const CONSENT = { version: '2026-12-06', required: true, deadlineReminders: true, marketing: false }
const BODY = {
  email: 'user@example.com',
  input: { state: 'Gujarat', industry: 'retail', employeeCount: 50, annualTurnoverCr: 5, processesPersonalData: false },
}

describe('POST /api/calculators/penalty-report — consent', () => {
  beforeEach(() => {
    process.env.RESEND_API_KEY = 're_test'
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
    mock.state.inserted = []
    mock.send.mockClear()
    mock.recordAssessmentConsent.mockClear()
  })

  it('rejects a request without consent before sending email or writing', async () => {
    const res = await post(BODY)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ success: false, error: 'consent_required' })
    expect(mock.send).not.toHaveBeenCalled()
    expect(mock.state.inserted).toHaveLength(0)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('rejects consent whose required box is not ticked', async () => {
    const res = await post({ ...BODY, consent: { ...CONSENT, required: false } })
    expect(res.status).toBe(400)
    expect(mock.send).not.toHaveBeenCalled()
  })

  it('sends the email then records consent with source penalty_calculator', async () => {
    const res = await post({ ...BODY, consent: CONSENT })
    expect(res.status).toBe(200)
    expect(mock.send).toHaveBeenCalledTimes(1)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledTimes(1)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledWith(
      mock.client,
      { email: 'user@example.com', consent: CONSENT, source: 'penalty_calculator', ip: '203.0.113.7' },
      'calculators/penalty-report'
    )
  })

  it('emails the best-matching assessment at its real price and saves no score', async () => {
    await post({ ...BODY, consent: CONSENT })
    const { html } = (mock.send.mock.calls[0] as unknown as [{ html: string }])[0]
    expect(html).toContain('/assessment/statutory-health')
    expect(html).toContain('₹499')
    expect(html).not.toMatch(/\(FREE\)|typical risk|April 2026/i)
    expect(mock.state.inserted.find((i) => i.table === 'assessments')?.row.overall_score).toBeNull()
  })
})

describe('POST /api/calculators/penalty-report: only our own report is sent', () => {
  let n = 0
  // A new address and IP per test, so one test's sends do not use up another's limit.
  const fresh = () => ({ email: `owner${++n}@example.com`, ip: `198.51.100.${n}` })
  const sent = () => (mock.send.mock.calls[0] as unknown as [{ attachments: Array<{ content: string }> }])[0]

  beforeEach(() => {
    mock.state.inserted = []
    mock.send.mockClear()
  })

  it('builds the PDF itself and ignores a file or summary in the request', async () => {
    const { email, ip } = fresh()
    const res = await post({ ...BODY, email, consent: CONSENT, pdfBase64: 'bm90IG91cnM=', summary: { currentCount: 999 } }, ip)
    expect(res.status).toBe(200)
    const { content } = sent().attachments[0]
    expect(Buffer.from(content, 'base64').subarray(0, 5).toString()).toBe('%PDF-')
    const row = mock.state.inserted.find((i) => i.table === 'assessments')?.row as { responses: { summary: { currentCount: number } } }
    expect(row.responses.summary.currentCount).toBe(calculateExposure(BODY.input as never).current.length)
  })

  it.each([
    ['no input', undefined],
    ['a made-up state', { ...BODY.input, state: 'Visit example.net' }],
    ['a made-up industry', { ...BODY.input, industry: 'Visit example.net' }],
    ['a made-up employee count', { ...BODY.input, employeeCount: 'Visit example.net' }],
    ['a made-up turnover', { ...BODY.input, annualTurnoverCr: 'Visit example.net' }],
  ])('rejects %s with 400 and sends nothing', async (_name, input) => {
    const { email, ip } = fresh()
    const res = await post({ ...BODY, email, input, consent: CONSENT, pdfBase64: 'JVBERi0=' }, ip)
    expect(res.status).toBe(400)
    expect(mock.send).not.toHaveBeenCalled()
  })

  it('stops one sender after 5 reports in an hour', async () => {
    const { ip } = fresh()
    const statuses: number[] = []
    for (let i = 0; i < 6; i++) statuses.push((await post({ ...BODY, email: fresh().email, consent: CONSENT }, ip)).status)
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429])
    expect(mock.send).toHaveBeenCalledTimes(5)
  })

  it('stops after 3 reports in an hour to one address, whatever the sender', async () => {
    const { email } = fresh()
    const statuses: number[] = []
    for (const to of [email, email.toUpperCase(), email, email]) statuses.push((await post({ ...BODY, email: to, consent: CONSENT }, fresh().ip)).status)
    expect(statuses).toEqual([200, 200, 200, 429])
  })
})
