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

import { POST } from '@/app/api/assessment/food-business-submit/route'

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/assessment/food-business-submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' },
      body: JSON.stringify(body),
    }) as never
  )
}

const USER_DETAILS = {
  fullName: 'Ramesh Sharma',
  email: 'owner@example.com',
  phone: '9876543210',
  companyName: 'Sharma Dhaba',
  state: 'Maharashtra',
  employeeCount: '10-19',
  industry: 'Hospitality',
}

// A realistic Food Business body (applicability + answers + client-computed score)
const BODY = {
  userDetails: USER_DETAILS,
  applicabilityResponses: { primary_state: 'Maharashtra', employee_count: '10_19', annual_turnover: '20_lakh_to_1_5_cr' },
  applicabilityResults: [],
  responses: { fssai_license_obtained: 'yes', fssai_displayed: 'no' },
  score: 50,
  categoryScores: {},
  actionItems: [],
}

const CONSENT = { version: '2026-12-06', required: true, deadlineReminders: false, marketing: true }

describe('POST /api/assessment/food-business-submit — consent', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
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

  it('saves the assessment and records consent once with the email and source', async () => {
    const res = await post({ ...BODY, consent: CONSENT })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(body.assessmentId).toBe('assessments-1')
    const saved = mock.state.insertedRows.find((r) => r.table === 'assessments')
    expect(saved).toBeDefined()
    expect(saved?.row.assessment_type).toBe(ASSESSMENT_TYPES.FOOD_BUSINESS)
    // Industry (now asked at Step 0) is kept with the other business details
    const savedResponses = saved?.row.responses as { userDetails: Record<string, unknown> }
    expect(savedResponses.userDetails.industry).toBe('Hospitality')
    expect(mock.recordAssessmentConsent).toHaveBeenCalledTimes(1)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledWith(
      mock.client,
      {
        email: 'owner@example.com',
        consent: CONSENT,
        source: ASSESSMENT_TYPES.FOOD_BUSINESS,
        ip: '203.0.113.7',
      },
      'assessment/food-business-submit'
    )
  })

  it('still requires consent when Supabase is unconfigured (local_ fallback)', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    const missing = await post(BODY)
    expect(missing.status).toBe(400)
    const ok = await post({ ...BODY, consent: CONSENT })
    expect(ok.status).toBe(200)
    expect((await ok.json()).assessmentId).toMatch(/^local_/)
  })
})
