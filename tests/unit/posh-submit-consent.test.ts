import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const mock = vi.hoisted(() => {
  const state = {
    insertedRows: [] as Array<{ table: string; row: Record<string, unknown> }>,
  }
  const client = {
    from: (table: string) => ({
      // Generic shape: lookups find nothing, inserts echo the row back.
      select: () => ({
        eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
      }),
      insert: (rows: Record<string, unknown> | Record<string, unknown>[]) => {
        const row = Array.isArray(rows) ? rows[0] : rows
        state.insertedRows.push({ table, row })
        return {
          select: () => ({
            single: async () => ({ data: { id: `${table}-1`, ...row }, error: null }),
          }),
        }
      },
    }),
  }
  return { state, client, recordAssessmentConsent: vi.fn(async () => {}), send: vi.fn(async () => ({ data: { id: 'msg-1' }, error: null })) }
})

vi.mock('resend', () => ({
  Resend: class {
    emails = { send: mock.send }
  },
}))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => mock.client,
}))

vi.mock('@/lib/rate-limit', () => ({
  checkRateLimit: () => true,
}))

// Keep the real parseConsentPayload / consentRequiredResponse; only observe the ledger write.
vi.mock('@/lib/consent/assessment-consent', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/consent/assessment-consent')>()
  return { ...actual, recordAssessmentConsent: mock.recordAssessmentConsent }
})

import { POST } from '@/app/api/assessment/posh-submit/route'

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/assessment/posh-submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' },
      body: JSON.stringify(body),
    }) as never
  )
}

const COMPANY_DETAILS = {
  fullName: 'Test User',
  email: 'user@example.com',
  phone: '9876543210',
  companyName: 'Test Tech Pvt Ltd',
}

const RESULTS = {
  overallScore: 0,
  riskLevel: 'critical',
  categoryScores: [],
  actionItems: [],
  compliantItems: [],
  nonCompliantItems: [],
  applicabilityResults: [],
  profile: {},
}

const BODY = {
  companyDetails: COMPANY_DETAILS,
  applicabilityResponses: { POSH_APP_001: '50_99' },
  complianceResponses: {},
  results: RESULTS,
  assessmentType: ASSESSMENT_TYPES.POSH,
}

const CONSENT = { version: '2026-12-06', required: true, deadlineReminders: true, marketing: false }

describe('POST /api/assessment/posh-submit — consent', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
    delete process.env.RESEND_API_KEY
    mock.state.insertedRows = []
    mock.recordAssessmentConsent.mockClear()
  })

  it('rejects a submit without consent with 400 consent_required and writes nothing', async () => {
    const res = await post(BODY)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ success: false, error: 'consent_required' })
    expect(mock.state.insertedRows).toHaveLength(0)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('rejects consent whose required box is not ticked', async () => {
    const res = await post({ ...BODY, consent: { ...CONSENT, required: false } })
    expect(res.status).toBe(400)
    expect(mock.state.insertedRows).toHaveLength(0)
  })

  it('saves the POSH row (companyDetails shape kept) and records consent once', async () => {
    const res = await post({ ...BODY, consent: CONSENT })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.savedToDb).toBe(true)
    const saved = mock.state.insertedRows.find((r) => r.table === 'posh_assessments')
    expect(saved).toBeDefined()
    expect(saved?.row.email).toBe('user@example.com')
    expect(saved?.row.full_name).toBe('Test User')
    expect(saved?.row.phone).toBe('9876543210')
    expect(saved?.row.company_name).toBe('Test Tech Pvt Ltd')
    expect(saved?.row.overall_score).toBe(0)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledTimes(1)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledWith(
      mock.client,
      {
        email: 'user@example.com',
        consent: CONSENT,
        source: ASSESSMENT_TYPES.POSH,
        ip: '203.0.113.7',
      },
      'assessment/posh-submit'
    )
  })

  it('still requires consent when Supabase is unconfigured (local_ fallback)', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    const missing = await post(BODY)
    expect(missing.status).toBe(400)
    expect(await missing.json()).toEqual({ success: false, error: 'consent_required' })
    const ok = await post({ ...BODY, consent: CONSENT })
    expect(ok.status).toBe(200)
    expect((await ok.json()).assessmentId).toMatch(/^local_/)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })
})

describe('POST /api/assessment/posh-submit: confirmation email', () => {
  it('never turns submitted text into markup or a subject line', async () => {
    const link = '<a href="https://example.net">Pay now</a>'
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
    process.env.RESEND_API_KEY = 're_test'
    try {
      const res = await post({
        ...BODY,
        consent: CONSENT,
        companyDetails: { ...COMPANY_DETAILS, fullName: link, companyName: link },
        results: { ...RESULTS, overallScore: link, riskLevel: link, actionItems: { length: link } },
      })
      expect(res.status).toBe(200)
      const { html, subject } = (mock.send.mock.calls[0] as unknown as [{ html: string; subject: string }])[0]
      expect(html).not.toContain('<a href="https://example.net"')
      expect(html).toContain('Dear &lt;a href=')
      expect(subject).not.toContain('Pay now')
    } finally {
      delete process.env.RESEND_API_KEY
    }
  })
})
