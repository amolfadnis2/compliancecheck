import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const mock = vi.hoisted(() => {
  const state = {
    insertedRows: [] as Array<{ table: string; row: Record<string, unknown> }>,
  }
  const client = {
    from: (table: string) => {
      if (table === 'users') {
        // Shape used by upsertLegacyUser (lib/persistence/legacy-user.ts):
        // look up by email, then insert when not found.
        return {
          select: () => ({
            eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }),
          }),
          insert: () => ({
            select: () => ({
              single: async () => ({ data: { id: 'user-1' }, error: null }),
            }),
          }),
        }
      }
      return {
        insert: (row: Record<string, unknown>) => {
          state.insertedRows.push({ table, row })
          return {
            select: () => ({
              single: async () => ({ data: { id: `${table}-1`, ...row }, error: null }),
            }),
          }
        },
      }
    },
  }
  return { state, client, recordAssessmentConsent: vi.fn(async () => {}) }
})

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

import { POST } from '@/app/api/assessment/state-wise-submit/route'

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/assessment/state-wise-submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' },
      body: JSON.stringify(body),
    }) as never
  )
}

const USER_DETAILS = {
  fullName: 'Test User',
  email: 'user@example.com',
  phone: '9876543210',
  companyName: 'Test Tech Pvt Ltd',
}

// Phase 1 answers carry the business profile (state / industry / size) for State-wise
const PHASE1 = { APP_02: 'maharashtra', APP_04: 'it_software', APP_06: '50-99' }
const PHASE2 = { EPF_01: 'yes', ESI_01: 'no' }
const SCORE = { overallScore: 50, categoryScores: {}, status: 'Needs Attention', gaps: [], compliantItems: [] }
const BASE = { userDetails: USER_DETAILS, phase1Responses: PHASE1, phase2Responses: PHASE2, scoreResult: SCORE }

const CONSENT = { version: '2026-12-06', required: true, deadlineReminders: false, marketing: true }

describe('POST /api/assessment/state-wise-submit — consent', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
    mock.state.insertedRows = []
    mock.recordAssessmentConsent.mockClear()
  })

  it('rejects a submit without consent with 400 consent_required and writes nothing', async () => {
    const res = await post(BASE)
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ success: false, error: 'consent_required' })
    expect(mock.state.insertedRows).toHaveLength(0)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('rejects consent whose required box is not ticked', async () => {
    const res = await post({ ...BASE, consent: { ...CONSENT, required: false } })
    expect(res.status).toBe(400)
    expect(mock.state.insertedRows).toHaveLength(0)
  })

  it('saves the assessment and records consent once with the email and source', async () => {
    const res = await post({ ...BASE, consent: CONSENT })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.assessmentId).toBe('assessments-1')
    const saved = mock.state.insertedRows.find((r) => r.table === 'assessments')
    expect(saved).toBeDefined()
    expect(saved?.row.assessment_type).toBe(ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledTimes(1)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledWith(
      mock.client,
      {
        email: 'user@example.com',
        consent: CONSENT,
        source: ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE,
        ip: '203.0.113.7',
      },
      'assessment/state-wise-submit'
    )
  })

  it('still requires consent when Supabase is unconfigured (local_ fallback)', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    const missing = await post(BASE)
    expect(missing.status).toBe(400)
    const ok = await post({ ...BASE, consent: CONSENT })
    expect(ok.status).toBe(200)
    expect((await ok.json()).assessmentId).toMatch(/^local_/)
  })
})

describe('POST /api/assessment/state-wise-submit: confirmation email', () => {
  const LINK = '<a href="https://example.net">Pay now</a>'

  it('never turns submitted text into markup or a subject line', async () => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
    process.env.RESEND_API_KEY = 're_test'
    const fetchMock = vi.fn(async (_url: string, _init: { body: string }) => new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    try {
      const res = await post({
        ...BASE,
        consent: CONSENT,
        userDetails: { ...USER_DETAILS, fullName: LINK, companyName: LINK },
        scoreResult: { ...SCORE, overallScore: LINK, status: LINK, categoryScores: { [LINK]: { percentage: LINK } } },
        applicabilitySummary: { applicableCount: LINK, criticalCount: LINK },
      })
      expect(res.status).toBe(200)
      const call = fetchMock.mock.calls.find(([url]) => url === 'https://api.resend.com/emails')
      const { html, subject } = JSON.parse(call![1].body)
      expect(html).not.toContain('<a href="https://example.net"')
      expect(html).toContain('Dear &lt;a href=')
      expect(subject).not.toContain('Pay now')
    } finally {
      vi.unstubAllGlobals()
      delete process.env.RESEND_API_KEY
    }
  })

  it('shows the real score, status and category names', async () => {
    process.env.RESEND_API_KEY = 're_test'
    const fetchMock = vi.fn(async (_url: string, _init: { body: string }) => new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
    try {
      await post({
        ...BASE,
        consent: CONSENT,
        scoreResult: { ...SCORE, categoryScores: { 'Labour Law': { percentage: 40 } } },
        applicabilitySummary: { applicableCount: 12, criticalCount: 3 },
      })
      const { html, subject } = JSON.parse(fetchMock.mock.calls[0][1].body)
      expect(subject).toBe('Your State-Wise Compliance Report - 50% Needs Attention')
      expect(html).toContain('Labour Law')
      expect(html).toContain('40%')
      expect(html).toContain('12 compliance requirements')
      expect(html).toContain('3 critical areas')
    } finally {
      vi.unstubAllGlobals()
      delete process.env.RESEND_API_KEY
    }
  })
})
