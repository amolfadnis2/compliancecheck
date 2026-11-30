import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/analytics/server', () => ({ captureServerException: vi.fn(async () => {}) }))

import { answerRows, findingsFromReport } from '@/lib/persistence/answers-findings'
import { buildReportData } from '@/lib/pdf/report-registry'
import { STATUTORY_HEALTH_QUESTIONS } from '@/lib/assessments/statutory-health-questions'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

describe('answerRows', () => {
  it('flattens answers, skipping empties and serialising non-strings', () => {
    expect(answerRows({ q1: 'yes', q2: '', q3: ['a', 'b'], q4: null })).toEqual([
      { question_id: 'q1', answer: 'yes' },
      { question_id: 'q3', answer: '["a","b"]' },
    ])
    expect(answerRows(undefined)).toEqual([])
  })
})

describe('findingsFromReport', () => {
  const answers = Object.fromEntries(STATUTORY_HEALTH_QUESTIONS.map((q, i) => [q.id, i % 3 === 0 ? 'no' : 'yes']))
  const row = {
    id: 'a1',
    assessment_type: ASSESSMENT_TYPES.STATUTORY_HEALTH,
    overall_score: 60,
    category_scores: {},
    responses: { answers, userDetails: {} },
  }

  it('is exactly the question-linked action items of the paid report', () => {
    const findings = findingsFromReport(row, ASSESSMENT_TYPES.STATUTORY_HEALTH)
    const report = buildReportData(ASSESSMENT_TYPES.STATUTORY_HEALTH, row)
    const reportIds = report.actionItems.map((a) => (a as { questionId?: string }).questionId).filter(Boolean)
    expect(findings.map((f) => f.questionId)).toEqual(reportIds)
    expect(findings.length).toBeGreaterThan(0)
    expect(findings.every((f) => ['critical', 'high', 'medium', 'low'].includes(f.severity))).toBe(true)
  })

  it('returns nothing for types without an adapter (calculators)', () => {
    expect(findingsFromReport(row, 'gratuity_calculator')).toEqual([])
  })
})
