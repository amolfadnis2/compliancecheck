import { describe, it, expect, vi, beforeEach } from 'vitest'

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

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/calculators/penalty-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' },
      body: JSON.stringify(body),
    }) as never
  )
}

const CONSENT = { version: '2026-12-06', required: true, deadlineReminders: true, marketing: false }
const BODY = {
  email: 'user@example.com',
  pdfBase64: 'JVBERi0=',
  input: { state: 'Gujarat', industry: 'retail', employeeCount: 50 },
  summary: { currentCount: 9 },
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
