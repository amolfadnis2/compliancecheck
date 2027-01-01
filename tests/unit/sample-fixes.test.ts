import { describe, expect, it } from 'vitest'
import { buildSampleReport } from '@/lib/pdf/sample-report-fixtures'
import { SAMPLE_REPORT_SLUGS } from '@/lib/pdf/sample-report-paths'
import { SAMPLE_FIXES } from '@/lib/payment/sample-fixes'

// The payment page says "From our sample report", so the text must really be in it.
describe('sample fixes shown before payment', () => {
  it.each(Object.values(SAMPLE_REPORT_SLUGS))('%s matches its sample report', (type) => {
    const fix = SAMPLE_FIXES[type]!
    const item = buildSampleReport(type)!.actionItems.find((a) => a.questionId === fix.questionId)!
    expect(fix).toEqual({
      questionId: item.questionId,
      title: item.title,
      law: item.governmentRef,
      penalty: item.penalty,
      deadline: item.deadline,
      steps: item.remediation.slice(0, 2),
      totalSteps: item.remediation.length,
    })
    expect(fix.totalSteps).toBeGreaterThan(2)
  })
})
