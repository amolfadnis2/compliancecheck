import { describe, it, expect } from 'vitest'
import { calculateLatePayment, contributionDueDate, type LatePaymentScheme } from '@/lib/calculators/penalty-exposure/late-payment'

const run = (scheme: LatePaymentScheme, wageMonth: string, paidOn: string, amount = 100_000) =>
  calculateLatePayment({ scheme, amount, wageMonth, paidOn })

describe('PF and ESIC late payment', () => {
  it('is due on the 15th of the next month', () => {
    expect(contributionDueDate('2026-08')).toBe('2026-09-15')
    expect(contributionDueDate('2026-12')).toBe('2027-01-15')
  })

  it('is not late on the due date', () => {
    expect(run('pf', '2026-08', '2026-09-15')).toMatchObject({ daysLate: 0, interest: 0, damages: 0, total: 0 })
  })

  it('charges 12% a year simple interest', () => {
    expect(run('pf', '2025-08', '2026-09-15')).toMatchObject({ daysLate: 365, interest: 12_000, damages: 12_000, total: 24_000 })
  })

  it('moves PF damages up at 2 and 4 months', () => {
    expect(run('pf', '2026-06', '2026-09-14').damagesRate).toBe('0.25% a month')
    expect(run('pf', '2026-06', '2026-09-15').damagesRate).toBe('0.5% a month')
    expect(run('pf', '2026-06', '2026-11-14').damagesRate).toBe('0.5% a month')
    expect(run('pf', '2026-06', '2026-11-15').damagesRate).toBe('1% a month')
  })

  it('uses 1% a month for ESIC dues from the 2026 regulations', () => {
    const r = run('esic', '2026-11', '2027-01-15')
    expect(r).toMatchObject({ dueDate: '2026-12-15', daysLate: 31, usesOldScale: false, damagesRate: '1% a month', damages: 1_019 })
  })

  it('uses the older yearly scale for older dues', () => {
    expect(run('pf', '2024-04', '2024-06-20')).toMatchObject({ usesOldScale: true, damagesRate: '5% a year' })
    expect(run('pf', '2024-05', '2024-06-20').usesOldScale).toBe(false)
    expect(run('esic', '2026-04', '2026-11-20')).toMatchObject({ usesOldScale: true, damagesRate: '25% a year' })
  })

  it('never charges more damages than the arrears', () => {
    expect(run('pf', '2015-01', '2026-12-01').damages).toBe(100_000)
  })
})
