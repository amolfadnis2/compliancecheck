import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('@/lib/partner/partner-store', () => ({
  partnerSubmitFields: vi.fn(() => ({ preparedBy: { firm: 'X' } })),
  onPartnerSubmitted: vi.fn(),
}))
vi.mock('@/lib/analytics/entry-source', () => ({
  getAcquisition: vi.fn(() => ({ source: 'test' })),
}))

import { submitAssessment, afterSubmit, SUBMIT_ERROR_COPY } from '@/lib/assessments/submit'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const contact = { fullName: 'Asha', email: 'a@b.com', phone: '9876543210', companyName: 'Acme' }
const consent = { required: true, deadlineReminders: false, marketing: false } as never

function okFetch(json: unknown, status = 200) {
  return vi.fn(async () => ({ ok: status < 400, status, json: async () => json })) as unknown as typeof fetch
}

describe('submitAssessment', () => {
  beforeEach(() => vi.clearAllMocks())

  it('posts consent, acquisition and partner fields', async () => {
    const f = okFetch({ assessmentId: 'abc' })
    const r = await submitAssessment({ type: ASSESSMENT_TYPES.DPDP, endpoint: '/x', body: { responses: { q: 1 } }, contact, consent, fetchImpl: f })
    expect(r).toMatchObject({ ok: true, assessmentId: 'abc' })
    const [url, init] = (f as unknown as { mock: { calls: [string, RequestInit][] } }).mock.calls[0]
    expect(url).toBe('/x')
    const sent = JSON.parse(init.body as string)
    expect(sent).toMatchObject({ responses: { q: 1 }, preparedBy: { firm: 'X' }, consent, acquisition: { source: 'test' } })
  })

  it('reads id as well as assessmentId', async () => {
    const r = await submitAssessment({ type: ASSESSMENT_TYPES.DPDP, endpoint: '/x', body: {}, contact, consent, fetchImpl: okFetch({ id: 'abc' }) })
    expect(r).toMatchObject({ ok: true, assessmentId: 'abc' })
  })

  it('accepts local_ ids from the server', async () => {
    const r = await submitAssessment({ type: ASSESSMENT_TYPES.DPDP, endpoint: '/x', body: {}, contact, consent, fetchImpl: okFetch({ assessmentId: 'local_1' }) })
    expect(r).toMatchObject({ ok: true, assessmentId: 'local_1' })
  })

  it('fails when fetch rejects', async () => {
    const f = vi.fn(async () => { throw new Error('net') }) as unknown as typeof fetch
    const r = await submitAssessment({ type: ASSESSMENT_TYPES.DPDP, endpoint: '/x', body: {}, contact, consent, fetchImpl: f })
    expect(r.ok).toBe(false)
  })

  it('fails on status 500', async () => {
    const r = await submitAssessment({ type: ASSESSMENT_TYPES.DPDP, endpoint: '/x', body: {}, contact, consent, fetchImpl: okFetch({ assessmentId: 'abc' }, 500) })
    expect(r.ok).toBe(false)
  })

  it('fails when the id is missing', async () => {
    const r = await submitAssessment({ type: ASSESSMENT_TYPES.DPDP, endpoint: '/x', body: {}, contact, consent, fetchImpl: okFetch({}) })
    expect(r.ok).toBe(false)
  })
})

describe('afterSubmit', () => {
  const mk = () => ({ clearDraft: vi.fn(), redirect: vi.fn(), onPartnerSubmitted: vi.fn(), storage: { setItem: vi.fn() } })

  it('keeps the draft when the save fails', () => {
    const deps = mk()
    const out = afterSubmit({ ok: false, error: 'x' }, deps)
    expect(deps.clearDraft).not.toHaveBeenCalled()
    expect(deps.redirect).not.toHaveBeenCalled()
    expect(out).toBe("We couldn't save your results. Your answers are safe — please try again.")
    expect(out).toBe(SUBMIT_ERROR_COPY)
  })

  it('clears the draft, notifies partner and redirects on success', () => {
    const deps = mk()
    const out = afterSubmit({ ok: true, assessmentId: 'abc', preparerId: 'p1' }, deps)
    expect(out).toBeNull()
    expect(deps.onPartnerSubmitted).toHaveBeenCalledWith('p1')
    expect(deps.clearDraft).toHaveBeenCalled()
    expect(deps.redirect).toHaveBeenCalledWith('abc')
    expect(deps.storage.setItem).not.toHaveBeenCalled()
  })

  it('stores the body locally for local_ ids', () => {
    const deps = mk()
    afterSubmit({ ok: true, assessmentId: 'local_9' }, { ...deps, body: { a: 1 } })
    expect(deps.storage.setItem).toHaveBeenCalledWith('assessment_local_9', JSON.stringify({ a: 1 }))
    expect(deps.redirect).toHaveBeenCalledWith('local_9')
  })

  it('keeps the draft for local_ and temp_ ids (the server did not save the row)', () => {
    for (const id of ['local_1', 'temp_2']) {
      const deps = mk()
      const out = afterSubmit({ ok: true, assessmentId: id }, { ...deps, body: { a: 1 } })
      expect(out).toBeNull()
      expect(deps.clearDraft).not.toHaveBeenCalled()
      expect(deps.storage.setItem).toHaveBeenCalled()
      expect(deps.redirect).toHaveBeenCalledWith(id)
    }
  })

  it('prefers server assessmentData, then localRecord, for temp_ ids', () => {
    const d1 = mk()
    afterSubmit({ ok: true, assessmentId: 'temp_1', assessmentData: { s: 1 } }, { ...d1, body: { a: 1 }, localRecord: () => ({ r: 1 }) })
    expect(d1.storage.setItem).toHaveBeenCalledWith('assessment_temp_1', JSON.stringify({ s: 1 }))
    const d2 = mk()
    afterSubmit({ ok: true, assessmentId: 'temp_2' }, { ...d2, body: { a: 1 }, localRecord: (id: string) => ({ id }) })
    expect(d2.storage.setItem).toHaveBeenCalledWith('assessment_temp_2', JSON.stringify({ id: 'temp_2' }))
  })
})
