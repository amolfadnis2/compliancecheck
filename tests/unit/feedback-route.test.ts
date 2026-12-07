import { describe, it, expect, vi, beforeEach } from 'vitest'

const mock = vi.hoisted(() => {
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'http://localhost:54321'
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role'
  const state = {
    inserts: [] as Record<string, unknown>[],
    // One result per insert call, in order
    insertResults: [] as Array<{ data: unknown; error: { code?: string; message: string } | null }>,
  }
  const client = {
    from: (table: string) => {
      if (table === 'assessments') {
        return {
          select: () => ({ eq: () => ({ single: async () => ({ data: null, error: { message: 'none' } }) }) }),
        }
      }
      return {
        insert: (row: Record<string, unknown>) => {
          state.inserts.push(row)
          const result = state.insertResults.shift() ?? { data: { id: 'f1' }, error: null }
          return { select: () => ({ single: async () => result }) }
        },
      }
    },
  }
  return { state, client, captureServerException: vi.fn(async () => {}) }
})

vi.mock('@supabase/supabase-js', () => ({ createClient: () => mock.client }))
vi.mock('@/lib/analytics/server', () => ({ captureServerException: mock.captureServerException }))
vi.mock('@/lib/rate-limit', () => ({ checkRateLimit: () => true }))

import { POST } from '@/app/api/feedback/route'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const POSH_ID = '11111111-2222-3333-4444-555555555555'

function post(body: unknown) {
  return POST(
    new Request('http://localhost/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    }) as never
  )
}

describe('POST /api/feedback', () => {
  beforeEach(() => {
    mock.state.inserts = []
    mock.state.insertResults = []
    mock.captureServerException.mockClear()
  })

  it('saves feedback with the assessment link', async () => {
    const res = await post({ assessmentType: ASSESSMENT_TYPES.STATUTORY_HEALTH, assessmentId: POSH_ID, npsScore: 9 })
    const json = await res.json()
    expect(json).toMatchObject({ success: true, message: 'Feedback saved successfully' })
    expect(mock.state.inserts).toHaveLength(1)
    expect(mock.state.inserts[0]).toMatchObject({ assessment_id: POSH_ID, nps_score: 9 })
  })

  it('retries without the assessment link when the id is not in assessments (POSH / Auto Dealer)', async () => {
    mock.state.insertResults = [
      { data: null, error: { code: '23503', message: 'violates foreign key constraint' } },
      { data: { id: 'f2' }, error: null },
    ]
    const res = await post({ assessmentType: ASSESSMENT_TYPES.POSH, assessmentId: POSH_ID, npsScore: 0 })
    const json = await res.json()
    expect(json).toMatchObject({ success: true, message: 'Feedback saved successfully' })
    expect(mock.state.inserts).toHaveLength(2)
    expect(mock.state.inserts[1]).toMatchObject({
      assessment_id: null,
      assessment_type: ASSESSMENT_TYPES.POSH,
      nps_score: 0,
    })
    expect(mock.captureServerException).not.toHaveBeenCalled()
  })

  it('reports other insert errors without retrying', async () => {
    mock.state.insertResults = [{ data: null, error: { code: '42501', message: 'denied' } }]
    const res = await post({ assessmentType: ASSESSMENT_TYPES.AUTO_DEALER, assessmentId: POSH_ID, npsScore: 7 })
    const json = await res.json()
    expect(json).toMatchObject({ success: true, warning: 'Saved to analytics only' })
    expect(mock.state.inserts).toHaveLength(1)
    expect(mock.captureServerException).toHaveBeenCalledTimes(1)
  })

  it('reports a failed retry', async () => {
    mock.state.insertResults = [
      { data: null, error: { code: '23503', message: 'fk' } },
      { data: null, error: { code: '42501', message: 'denied' } },
    ]
    const res = await post({ assessmentType: ASSESSMENT_TYPES.POSH, assessmentId: POSH_ID, npsScore: 5 })
    expect(await res.json()).toMatchObject({ success: true, warning: 'Saved to analytics only' })
    expect(mock.state.inserts).toHaveLength(2)
    expect(mock.captureServerException).toHaveBeenCalledTimes(1)
  })
})
