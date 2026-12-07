import { describe, it, expect, vi, beforeEach } from 'vitest'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const mock = vi.hoisted(() => {
  const state = {
    row: null as Record<string, unknown> | null,
    updates: [] as Array<{ table: string; payload: Record<string, unknown>; id: unknown; guard?: [string, unknown] }>,
    /** Simulates another request saving a contact between our read and our update. */
    raceEmail: null as string | null,
  }
  const client = {
    from: (table: string) => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({ data: state.row, error: null }),
          single: async () => ({ data: state.row, error: state.row ? null : { message: 'not found' } }),
        }),
      }),
      update: (payload: Record<string, unknown>) => ({
        eq: (_col: string, id: unknown) => {
          // Conditional update: only while user_email is still what was read
          const guarded = (guard: [string, unknown]) => ({
            select: async () => {
              const current = state.raceEmail ?? (state.row?.user_email as string | null) ?? null
              const matches = guard[0] === 'is' ? current === null : current === guard[1]
              if (matches) state.updates.push({ table, payload, id, guard })
              return { data: matches ? [{ id }] : [], error: null }
            },
          })
          return {
            is: (_c: string, v: unknown) => guarded(['is', v]),
            eq: (_c: string, v: unknown) => guarded(['eq', v]),
          }
        },
      }),
    }),
  }
  return {
    state,
    client,
    recordAssessmentConsent: vi.fn(async () => {}),
    resolveContactAndOrg: vi.fn(async () => ({
      contactId: 'contact-1',
      organizationId: 'org-1',
      columns: { contact_id: 'contact-1', organization_id: 'org-1' },
    })),
    recordFromRow: vi.fn(async () => {}),
    getEntitlement: vi.fn(async () => 'none'),
    checkRateLimit: vi.fn(() => true),
  }
})

vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: mock.checkRateLimit }))

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => mock.client,
}))

vi.mock('@/lib/consent/assessment-consent', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/consent/assessment-consent')>()
  return { ...actual, recordAssessmentConsent: mock.recordAssessmentConsent }
})

vi.mock('@/lib/persistence/identity', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/persistence/identity')>()
  return { ...actual, resolveContactAndOrg: mock.resolveContactAndOrg }
})

vi.mock('@/lib/persistence/answers-findings', () => ({
  recordFromRow: mock.recordFromRow,
}))

vi.mock('@/lib/payment/entitlement', () => ({
  getEntitlement: mock.getEntitlement,
}))

vi.mock('@/lib/benchmarks/peer-averages', () => ({
  getPeerAverages: async () => null,
}))

import { POST } from '@/app/api/assessment/auto-dealer/contact/route'
import { GET } from '@/app/api/assessment/auto-dealer/[id]/report.pdf/route'

const ID = '11111111-2222-3333-4444-555555555555'

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/assessment/auto-dealer/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '203.0.113.7, 10.0.0.1' },
      body: JSON.stringify(body),
    }) as never
  )
}

const CONTACT = {
  fullName: 'Ramesh Yadav',
  email: 'Ramesh@YamahaTest.co.in',
  phone: '9123456780',
  companyName: 'Ramesh Motors',
}
const CONSENT = { version: '2026-12-06', required: true, deadlineReminders: true, marketing: false }

function baseRow(overrides: Record<string, unknown> = {}) {
  return {
    id: ID,
    user_email: null,
    email_verified: false,
    full_name: null,
    phone: null,
    company_name: null,
    responses: { AD_APP_001: 'pvt_ltd', AD_APP_003: '20_49', AD_APP_008: '4w_only', AD_APP_011: 'yes' },
    gap_analysis: [],
    price_tier: null,
    labour_regime: 'new',
    payment_status: 'pending',
    organization_id: null,
    question_set_version: '2026-11-30',
    ...overrides,
  }
}

describe('POST /api/assessment/auto-dealer/contact', () => {
  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
    mock.state.row = baseRow()
    mock.state.updates = []
    mock.state.raceEmail = null
    mock.checkRateLimit.mockReset()
    mock.checkRateLimit.mockReturnValue(true)
    mock.recordAssessmentConsent.mockClear()
    mock.resolveContactAndOrg.mockClear()
    mock.recordFromRow.mockClear()
  })

  it('rejects a request without consent with 400 consent_required and writes nothing', async () => {
    const res = await post({ assessmentId: ID, contact: CONTACT })
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ success: false, error: 'consent_required' })
    expect(mock.state.updates).toHaveLength(0)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('rejects an invalid phone with 400 invalid_contact and field errors', async () => {
    const res = await post({ assessmentId: ID, contact: { ...CONTACT, phone: '123' }, consent: CONSENT })
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.success).toBe(false)
    expect(body.error).toBe('invalid_contact')
    expect(body.errors.phone).toBeTruthy()
    expect(mock.state.updates).toHaveLength(0)
  })

  it('saves the contact with a lower-cased email, identity columns and records consent', async () => {
    const res = await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(res.status).toBe(200)
    expect((await res.json()).success).toBe(true)
    expect(mock.state.updates).toHaveLength(1)
    const { table, payload, id } = mock.state.updates[0]
    expect(table).toBe('auto_dealer_assessments')
    expect(id).toBe(ID)
    expect(payload).toMatchObject({
      user_email: 'ramesh@yamahatest.co.in',
      full_name: 'Ramesh Yadav',
      phone: '9123456780',
      company_name: 'Ramesh Motors',
      contact_id: 'contact-1',
      organization_id: 'org-1',
    })
    expect(mock.resolveContactAndOrg).toHaveBeenCalledWith(
      mock.client,
      expect.objectContaining({ email: 'ramesh@yamahatest.co.in', companyName: 'Ramesh Motors', industry: 'Automotive dealership' }),
      expect.objectContaining({ route: 'assessment/auto-dealer/contact', asPartner: false })
    )
    expect(mock.recordAssessmentConsent).toHaveBeenCalledTimes(1)
    expect(mock.recordAssessmentConsent).toHaveBeenCalledWith(
      mock.client,
      { email: 'ramesh@yamahatest.co.in', consent: CONSENT, source: ASSESSMENT_TYPES.AUTO_DEALER, ip: '203.0.113.7' },
      'assessment/auto-dealer/contact'
    )
  })

  it('refreshes findings so they carry the new organization', async () => {
    await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(mock.recordFromRow).toHaveBeenCalledTimes(1)
    const [, row, opts] = mock.recordFromRow.mock.calls[0] as unknown as [unknown, Record<string, unknown>, Record<string, unknown>]
    expect(row.organization_id).toBe('org-1')
    expect(opts).toMatchObject({ table: 'auto_dealer_assessments', type: ASSESSMENT_TYPES.AUTO_DEALER })
  })

  it('returns 404 when the assessment does not exist', async () => {
    mock.state.row = null
    const res = await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(res.status).toBe(404)
    expect(mock.state.updates).toHaveLength(0)
  })

  it('returns 409 contact_already_set when a different email is already saved', async () => {
    mock.state.row = baseRow({ user_email: 'someone@else.com' })
    const res = await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ success: false, error: 'contact_already_set' })
    expect(mock.state.updates).toHaveLength(0)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('returns 404 for an id that is not a UUID, without touching the database', async () => {
    const res = await post({ assessmentId: 'not-a-uuid', contact: CONTACT, consent: CONSENT })
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ success: false, error: 'Assessment not found' })
    expect(mock.state.updates).toHaveLength(0)
    expect(mock.resolveContactAndOrg).not.toHaveBeenCalled()
  })

  it('only updates while no other contact has been saved (409 when one lands in between)', async () => {
    mock.state.row = baseRow({ user_email: null })
    mock.state.raceEmail = 'someone@else.com'
    const res = await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(res.status).toBe(409)
    expect(await res.json()).toEqual({ success: false, error: 'contact_already_set' })
    expect(mock.state.updates).toHaveLength(0)
    expect(mock.recordAssessmentConsent).not.toHaveBeenCalled()
  })

  it('guards the update on user_email being null for a fresh row', async () => {
    await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(mock.state.updates[0].guard).toEqual(['is', null])
  })

  it('rate-limits by IP with 429', async () => {
    mock.checkRateLimit.mockReturnValue(false)
    const res = await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(res.status).toBe(429)
    expect(mock.checkRateLimit).toHaveBeenCalledWith('submit:203.0.113.7', 10, 60_000)
    expect(mock.state.updates).toHaveLength(0)
  })

  it('is idempotent for the same email', async () => {
    mock.state.row = baseRow({ user_email: 'ramesh@yamahatest.co.in' })
    const res = await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(res.status).toBe(200)
    expect((await res.json()).success).toBe(true)
    expect(mock.state.updates[0].guard).toEqual(['eq', 'ramesh@yamahatest.co.in'])
  })

  it('does not 500 when Supabase is unconfigured (still requires consent)', async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL
    delete process.env.SUPABASE_SERVICE_ROLE_KEY
    const missing = await post({ assessmentId: ID, contact: CONTACT })
    expect(missing.status).toBe(400)
    const ok = await post({ assessmentId: ID, contact: CONTACT, consent: CONSENT })
    expect(ok.status).toBe(200)
    expect((await ok.json()).success).toBe(true)
  })
})

describe('GET /api/assessment/auto-dealer/[id]/report.pdf', () => {
  function get() {
    return GET(
      new Request(`http://localhost/api/assessment/auto-dealer/${ID}/report.pdf`, {
        headers: { Accept: 'application/json' },
      }) as never,
      { params: { id: ID } }
    )
  }

  beforeEach(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost'
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
  })

  it('returns contact_required before contact', async () => {
    mock.state.row = baseRow({ user_email: null })
    const res = await get()
    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: 'contact_required' })
  })

  it('returns JSON once contact is saved, without an email code check', async () => {
    mock.state.row = baseRow({ user_email: 'ramesh@yamahatest.co.in', email_verified: false })
    const res = await get()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body.email).toBe('ramesh@yamahatest.co.in')
  })
})
