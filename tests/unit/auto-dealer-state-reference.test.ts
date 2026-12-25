import { describe, expect, it } from 'vitest'
import { APPLICABILITY_QUESTIONS } from '@/lib/assessments/auto-dealer/applicability-questions'
import { getPtReference, toGstRate } from '@/lib/assessments/auto-dealer/state-reference'
import { getAllPtStates } from '@/lib/content/professional-tax'

const one = (code: string) => getPtReference([code])[0]

describe('Auto Dealer state annexure: Professional Tax', () => {
  it('shows the slabs for a state that levies PT', () => {
    const wb = one('WB')
    expect(wb).toMatchObject({ stateName: 'West Bengal', status: 'applies', effectiveDate: '2026-10-01' })
    expect(wb.slabs).toHaveLength(5)
    expect(wb.slabs[0]).toEqual({ salary: 'Up to Rs 20,000 a month', tax: 'Nil' })
    expect(one('KA').slabs[0].salary).toBe('Up to Rs 25,000 a month')
    expect(one('MP').status).toBe('applies')
  })

  it('says PT does not apply only where that has been verified', () => {
    for (const code of ['DL', 'HR', 'RJ', 'UP']) expect(one(code).status).toBe('none')
  })

  it('asks the reader to check a state we have not verified, instead of saying it does not apply', () => {
    for (const code of ['TN', 'PB', 'KL', 'BR']) {
      expect(one(code)).toMatchObject({ status: 'check', slabs: [] })
    }
  })

  it('knows every state offered in the questionnaire', () => {
    const options = APPLICABILITY_QUESTIONS.find((q) => q.id === 'AD_APP_006')?.options ?? []
    const codes = options.map((o) => o.value).filter((v) => v !== 'other')
    expect(codes.length).toBeGreaterThan(15)
    const names = new Set(getAllPtStates().map((s) => s.state))
    for (const ref of getPtReference(codes)) expect(names).toContain(ref.stateName)
    expect(getPtReference(codes)).toHaveLength(codes.length)
    expect(getPtReference(['other'])).toEqual([])
  })
})

describe('Auto Dealer state annexure: GST rows', () => {
  it('maps a database row to the fields the page reads', () => {
    expect(
      toGstRate({ hsn: '8703', description: 'Large car', rate: 28, cess: 12, total_rate: '40.00' })
    ).toEqual({ hsn: '8703', description: 'Large car', totalRate: 40 })
  })
})
