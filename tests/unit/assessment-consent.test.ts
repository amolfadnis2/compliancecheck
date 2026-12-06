import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/persistence/identity', () => ({ recordConsent: vi.fn(async () => {}) }))

import { recordConsent } from '@/lib/persistence/identity'
import { parseConsentPayload, recordAssessmentConsent, consentRequiredResponse } from '@/lib/consent/assessment-consent'
import { ASSESSMENT_CONSENT } from '@/lib/constants/consent'
import type { SupabaseClient } from '@supabase/supabase-js'

const db = {} as SupabaseClient
const mocked = vi.mocked(recordConsent)

beforeEach(() => {
  mocked.mockReset()
  mocked.mockResolvedValue(undefined)
})

describe('ASSESSMENT_CONSENT', () => {
  it('has the exact version and label', () => {
    expect(ASSESSMENT_CONSENT.version).toBe('assessment-v1-2026-12-06')
    expect(ASSESSMENT_CONSENT.requiredLabel).toBe(
      'I agree to the Terms and Privacy Policy and to ComplianceCheck storing these details to prepare and deliver my report'
    )
  })
})

describe('parseConsentPayload', () => {
  it('returns null for invalid input', () => {
    expect(parseConsentPayload({})).toBeNull()
    expect(parseConsentPayload(null)).toBeNull()
    expect(parseConsentPayload({ consent: { required: false, version: 'x' } })).toBeNull()
    expect(parseConsentPayload({ consent: { required: true } })).toBeNull()
    expect(parseConsentPayload({ consent: { required: true, version: '' } })).toBeNull()
  })
  it('defaults optional flags to false', () => {
    expect(parseConsentPayload({ consent: { required: true, version: 'v' } })).toEqual({
      version: 'v', required: true, deadlineReminders: false, marketing: false,
    })
  })
  it('reads optional flags', () => {
    expect(parseConsentPayload({ consent: { required: true, version: 'v', deadlineReminders: true, marketing: true } }))
      .toEqual({ version: 'v', required: true, deadlineReminders: true, marketing: true })
  })
})

describe('recordAssessmentConsent', () => {
  const base = { version: 'v', required: true as const, deadlineReminders: false, marketing: false }
  const purposes = () => mocked.mock.calls.map(c => c[1].purpose)

  it('records the three required purposes', async () => {
    await recordAssessmentConsent(db, { email: 'a@b.com', consent: base, source: 'dpdp' }, 'r')
    expect(purposes()).toEqual(['terms', 'privacy_policy', 'report_delivery'])
    for (const c of mocked.mock.calls) {
      expect(c[1].source).toBe('dpdp')
      expect(c[1].policyVersion).toBe('v')
      expect(c[2]).toBe('r')
    }
  })
  it('adds optional purposes', async () => {
    await recordAssessmentConsent(db, { email: 'a@b.com', consent: { ...base, deadlineReminders: true, marketing: true }, source: 'dpdp' }, 'r')
    expect(purposes()).toEqual(['terms', 'privacy_policy', 'report_delivery', 'deadline_reminders', 'marketing'])
  })
  it('does not throw when recordConsent rejects', async () => {
    mocked.mockRejectedValue(new Error('boom'))
    await expect(recordAssessmentConsent(db, { email: 'a@b.com', consent: base, source: 'dpdp' }, 'r')).resolves.toBeUndefined()
  })
})

describe('consentRequiredResponse', () => {
  it('is a 400 consent_required', async () => {
    const res = consentRequiredResponse()
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ success: false, error: 'consent_required' })
  })
})
