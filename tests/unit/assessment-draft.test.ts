import { describe, it, expect } from 'vitest'
import { readDraft } from '@/lib/assessments/draft'

const now = new Date('2026-12-06T10:00:00Z')
const iso = (msAgo: number) => new Date(now.getTime() - msAgo).toISOString()

describe('readDraft', () => {
  it('restores to the contact step', () => {
    const d = readDraft<{ a: number }>(JSON.stringify({ version: 2, stage: 'contact', data: { a: 1 }, savedAt: iso(1000) }), now)
    expect(d?.stage).toBe('contact')
    expect(d?.data.a).toBe(1)
  })

  it('drops drafts older than 24h', () => {
    const raw = JSON.stringify({ version: 2, stage: 'contact', data: {}, savedAt: iso(25 * 3600 * 1000) })
    expect(readDraft(raw, now)).toBeNull()
  })

  it('rejects v2 drafts with missing or non-object data', () => {
    for (const data of [undefined, null, 5, 'x']) {
      const raw = JSON.stringify({ version: 2, stage: 'step0', data, savedAt: iso(1000) })
      expect(readDraft(raw, now)).toBeNull()
    }
  })

  it('returns null for garbage and null', () => {
    expect(readDraft('{not json', now)).toBeNull()
    expect(readDraft(null, now)).toBeNull()
  })

  it('migrates a legacy draft', () => {
    const legacy = { step: 3, userDetails: { fullName: 'Asha', email: 'a@b.com', phone: '9876543210', companyName: 'Acme', state: 'Goa' }, savedAt: iso(1000) }
    const d = readDraft<unknown>(JSON.stringify(legacy), now, () => 'questions')
    expect(d?.version).toBe(2)
    expect(d?.stage).toBe('questions')
    expect(d?.contact).toEqual({ fullName: 'Asha', email: 'a@b.com', phone: '9876543210', companyName: 'Acme' })
  })

  it('lifts contactName/contactEmail from organizationProfile', () => {
    const legacy = { organizationProfile: { contactName: 'Ravi', contactEmail: 'r@x.com' }, savedAt: iso(1000) }
    const d = readDraft<unknown>(JSON.stringify(legacy), now)
    expect(d?.contact).toMatchObject({ fullName: 'Ravi', email: 'r@x.com' })
  })
})
