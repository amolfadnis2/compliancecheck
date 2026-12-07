import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const mock = vi.hoisted(() => {
  const state = {
    usersUpsertCalls: 0,
    insertedRow: null as null | Record<string, unknown>,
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
          insert: () => {
            state.usersUpsertCalls += 1
            return {
              select: () => ({
                single: async () => ({ data: { id: 'user-1' }, error: null }),
              }),
            }
          },
        }
      }
      return {
        insert: (row: Record<string, unknown>) => {
          state.insertedRow = row
          return {
            select: () => ({
              single: async () => ({ data: { id: 'assessment-1', ...row }, error: null }),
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

import { POST } from '@/app/api/assessment/dpdp-submit/route'

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/assessment/dpdp-submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' },
      body: JSON.stringify(body),
    }) as never
  )
}

const BASE_PROFILE = {
  state: 'Maharashtra',
  employeeCount: '50-99',
  industry: 'IT/Software',
  revenue: '₹5-10 crore',
  processesChildrenData: 'no',
  processesHealthData: 'no',
  processesSensitiveData: 'no',
  crossBorderTransfers: 'no',
}

const CONTACT = {
  fullName: 'Test User',
  email: 'user@example.com',
  phone: '9876543210',
  companyName: 'Test Tech Pvt Ltd',
}

const CONSENT = { version: '2026-12-06', required: true, deadlineReminders: false, marketing: true }

describe('POST /api/assessment/dpdp-submit', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
    mock.state.usersUpsertCalls = 0
    mock.state.insertedRow = null
    mock.recordAssessmentConsent.mockClear()
  })

  it('accepts a payload with no contact info and does not upsert a users row', async () => {
    const res = await post({ organizationProfile: BASE_PROFILE, responses: {}, consent: CONSENT })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.success).toBe(true)
    expect(mock.state.usersUpsertCalls).toBe(0)
    // assessments.user_id is NOT NULL: contact-less rows belong to the anonymous user
    expect(mock.state.insertedRow?.user_id).toBe('00000000-0000-0000-0000-000000000000')
  })

  it('still upserts a users row when email is present', async () => {
    const res = await post({
      organizationProfile: { ...BASE_PROFILE, email: 'user@example.com', fullName: 'Test User' },
      responses: {},
      consent: CONSENT,
    })
    expect(res.status).toBe(200)
    expect(mock.state.usersUpsertCalls).toBe(1)
    expect(mock.state.insertedRow?.user_id).toBe('user-1')
  })

  it('rejects a submit without consent with 400 consent_required and writes nothing', async () => {
    const res = await post({ organizationProfile: { ...BASE_PROFILE, ...CONTACT }, responses: {} })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ success: false, error: 'consent_required' })
    expect(mock.state.insertedRow).toBeNull()
    expect(mock.state.usersUpsertCalls).toBe(0)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('rejects consent whose required box is not ticked', async () => {
    const res = await post({
      organizationProfile: { ...BASE_PROFILE, ...CONTACT },
      responses: {},
      consent: { ...CONSENT, required: false },
    })
    expect(res.status).toBe(400)
    expect(mock.state.insertedRow).toBeNull()
  })

  it('saves the contact from organizationProfile and records consent once with the email and source', async () => {
    const res = await post({ organizationProfile: { ...BASE_PROFILE, ...CONTACT }, responses: {}, consent: CONSENT })
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.assessmentId).toBe('assessment-1')
    expect(mock.state.insertedRow?.assessment_type).toBe(ASSESSMENT_TYPES.DPDP)
    expect(mock.state.insertedRow?.user_id).toBe('user-1')
    expect(mock.state.insertedRow?.user_details).toMatchObject(CONTACT)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledTimes(1)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledWith(
      mock.client,
      {
        email: 'user@example.com',
        consent: CONSENT,
        source: ASSESSMENT_TYPES.DPDP,
        ip: '203.0.113.7',
      },
      'assessment/dpdp-submit'
    )
  })

  it('still requires consent when Supabase is unconfigured (local_ fallback)', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    const missing = await post({ organizationProfile: { ...BASE_PROFILE, ...CONTACT }, responses: {} })
    expect(missing.status).toBe(400)
    const ok = await post({ organizationProfile: { ...BASE_PROFILE, ...CONTACT }, responses: {}, consent: CONSENT })
    expect(ok.status).toBe(200)
    expect((await ok.json()).assessmentId).toMatch(/^local_/)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })
})
