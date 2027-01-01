import { describe, it, expect } from 'vitest'
import { LABOUR_CODE_QUESTIONS, calculateLabourCodeScore } from '@/lib/assessments/labour-code-questions'
import { adaptLabourCode } from '@/lib/pdf/report-data-adapter'

// IR Code s.71: last-in-first-out is the default, but an employer may depart
// from it under an agreement with the worker or for reasons recorded.
const ir7 = LABOUR_CODE_QUESTIONS.find((q) => q.id === 'ir_7')!
const [lifo, recorded, unrecorded, notApplicable] = ir7.options!

function irScore(answer: string): number {
  return calculateLabourCodeScore({ ir_7: answer }).categoryScores.industrial_relations
}

function reportStatus(answer: string): 'action' | 'compliant' | 'none' {
  const report = adaptLabourCode({ overall_score: 0, category_scores: {}, responses: { answers: { ir_7: answer } } })
  if (report.actionItems.some((a) => a.questionId === 'ir_7')) return 'action'
  if (report.compliantItems.some((c) => c.questionId === 'ir_7')) return 'compliant'
  return 'none'
}

describe('ir_7 retrenchment selection', () => {
  it('has the four answers in order', () => {
    expect(ir7.options).toHaveLength(4)
    expect(recorded).toMatch(/agreement|recorded/i)
    expect(unrecorded).toMatch(/no agreement and no recorded reasons/i)
    expect(notApplicable).toMatch(/^Not applicable/)
  })

  it('scores LIFO and a recorded departure as compliant, an unrecorded one as a gap', () => {
    expect(irScore(lifo)).toBeGreaterThan(0)
    expect(irScore(recorded)).toBe(irScore(lifo))
    expect(irScore(unrecorded)).toBe(0)
  })

  it('still scores the old "No, different criteria used" answer on saved rows as a gap', () => {
    expect(irScore('No, different criteria used')).toBe(0)
  })

  it('the PDF report agrees with the score', () => {
    expect(reportStatus(lifo)).toBe('compliant')
    expect(reportStatus(recorded)).toBe('compliant')
    expect(reportStatus(unrecorded)).toBe('action')
  })
})
