import { describe, it, expect, vi, beforeEach } from 'vitest'
import { NextRequest } from 'next/server'

const h = vi.hoisted(() => ({
  sent: [] as { to: string; subject: string; html: string; attachments: { content: string }[] }[],
  report: {} as Record<string, unknown>,
}))

vi.mock('resend', () => ({
  Resend: class { emails = { send: async (m: (typeof h.sent)[number]) => { h.sent.push(m); return { data: { id: 'm1' }, error: null } } } },
}))
vi.mock('@/lib/report/paid-report', () => ({ generatePaidReportPdf: async () => h.report }))
vi.mock('@/lib/partner/server', () => ({ getAssessmentPartner: async () => ({ preparedBy: null }) }))

import { POST } from '@/app/api/email/send-report/route'

const post = (body: Record<string, unknown>) =>
  POST(new NextRequest('http://localhost/api/email/send-report', { method: 'POST', body: JSON.stringify(body) }))
// A fresh id per call: the route allows 3 sends per assessment per hour.
const saved = () => ({ email: 'owner@example.com', assessmentId: crypto.randomUUID(), assessmentType: 'statutory_health' })

beforeEach(() => {
  h.sent.length = 0
  h.report = { bytes: new TextEncoder().encode('real report'), filename: 'r.pdf', companyName: 'Acme', score: 40 }
  vi.stubEnv('RESEND_API_KEY', 'k')
  vi.stubEnv('REPORT_SHARE_SECRET', '')
})

describe('POST /api/email/send-report', () => {
  it.each([
    ['a made-up assessment type', { assessmentType: 'made_up' }],
    ['no assessment type', { assessmentType: undefined }],
    ['an id that is not a saved assessment', { assessmentId: 'anything' }],
  ])('never emails a caller-supplied file for %s', async (_name, override) => {
    const res = await post({ ...saved(), pdfBase64: 'QUJD', ...override })
    expect(res.status).toBe(400)
    expect(h.sent).toHaveLength(0)
  })

  it('attaches the server-rendered report, not the file in the request', async () => {
    const res = await post({ ...saved(), pdfBase64: 'QUJD' })
    expect(res.status).toBe(200)
    expect(Buffer.from(h.sent[0].attachments[0].content, 'base64').toString()).toBe('real report')
  })

  it.each([['unauthorized', 403], ['payment_required', 402], ['not_found', 404]])('sends nothing when the report is %s', async (error, status) => {
    h.report = { error }
    expect((await post(saved())).status).toBe(status)
    expect(h.sent).toHaveLength(0)
  })

  it.each(['statutory_health', 'posh', 'food_business'])('escapes the company name in the %s email', async (assessmentType) => {
    h.report.companyName = '<a href="https://evil.example">Pay</a>'
    await post({ ...saved(), assessmentType })
    expect(h.sent[0].html).not.toContain('<a href="https://evil.example">')
    expect(h.sent[0].html).toContain('&lt;a href=')
  })

  it('takes company name and score from the saved report, not the request', async () => {
    await post({ ...saved(), companyName: 'Spoofed Ltd', score: '<b>99</b>' })
    expect(h.sent[0].subject).toContain('Acme')
    expect(h.sent[0].html).not.toContain('Spoofed')
    expect(h.sent[0].html).toContain('40%')
  })
})
