import { describe, it, expect } from 'vitest'
import {
  calculateGst,
  checkRegistration,
  registrationThreshold,
  calculateLateReturn,
  summariseExposure,
  isTimeBarred,
  lastFilingDate,
  type LateReturnInput,
} from '@/lib/calculators/gst'

describe('calculateGst', () => {
  it('adds 18% on an exclusive amount, split CGST/SGST intra-state', () => {
    const r = calculateGst({ amount: 1000, rate: 18, mode: 'exclusive', supply: 'intra' })
    expect(r).toMatchObject({ taxableValue: 1000, totalTax: 180, cgst: 90, sgst: 90, igst: 0, grossAmount: 1180 })
  })
  it('backs GST out of an inclusive amount as IGST inter-state', () => {
    const r = calculateGst({ amount: 1180, rate: 18, mode: 'inclusive', supply: 'inter' })
    expect(r).toMatchObject({ taxableValue: 1000, totalTax: 180, cgst: 0, sgst: 0, igst: 180, grossAmount: 1180 })
  })
  it('handles 0% and 40%', () => {
    expect(calculateGst({ amount: 500, rate: 0, mode: 'exclusive', supply: 'intra' }).totalTax).toBe(0)
    expect(calculateGst({ amount: 1400, rate: 40, mode: 'inclusive', supply: 'intra' }).taxableValue).toBe(1000)
  })
})

describe('registration', () => {
  it('uses ₹40L for goods, ₹20L for services, ₹20L goods in opted-out states, ₹10L in special states', () => {
    expect(registrationThreshold('Maharashtra', 'goods')).toBe(4_000_000)
    expect(registrationThreshold('Maharashtra', 'services')).toBe(2_000_000)
    expect(registrationThreshold('Maharashtra', 'mixed')).toBe(2_000_000)
    expect(registrationThreshold('Telangana', 'goods')).toBe(2_000_000)
    expect(registrationThreshold('Manipur', 'goods')).toBe(1_000_000)
    expect(registrationThreshold('Tripura', 'services')).toBe(1_000_000)
  })
  it('requires registration above threshold or on a compulsory trigger', () => {
    expect(checkRegistration({ state: 'Gujarat', supplyType: 'goods', turnover: 3_000_000, triggers: [] }).registrationRequired).toBe(false)
    expect(checkRegistration({ state: 'Gujarat', supplyType: 'goods', turnover: 4_100_000, triggers: [] }).reason).toBe('turnover')
    const r = checkRegistration({ state: 'Gujarat', supplyType: 'goods', turnover: 100_000, triggers: ['ecommerce_seller'] })
    expect(r.registrationRequired).toBe(true)
    expect(r.reason).toBe('compulsory')
  })
  it('checks composition limits and bars', () => {
    expect(checkRegistration({ state: 'Kerala', supplyType: 'goods', turnover: 14_000_000, triggers: [] }).composition.eligible).toBe(true)
    expect(checkRegistration({ state: 'Sikkim', supplyType: 'goods', turnover: 8_000_000, triggers: [] }).composition.eligible).toBe(false)
    expect(checkRegistration({ state: 'Kerala', supplyType: 'services', turnover: 4_000_000, triggers: [] }).composition.eligible).toBe(true)
    expect(checkRegistration({ state: 'Kerala', supplyType: 'goods', turnover: 5_000_000, triggers: ['interstate_goods'] }).composition.eligible).toBe(false)
  })
  it('flags e-invoice and annual return applicability', () => {
    const r = checkRegistration({ state: 'Delhi', supplyType: 'goods', turnover: 120_000_000, triggers: [] })
    expect(r).toMatchObject({ eInvoiceMandatory: true, eInvoiceThirtyDayLimit: true, gstr9Required: true, gstr9cRequired: true })
    const small = checkRegistration({ state: 'Delhi', supplyType: 'goods', turnover: 15_000_000, triggers: [] })
    expect(small).toMatchObject({ eInvoiceMandatory: false, gstr9Required: false, gstr9cRequired: false })
  })
})

const base: LateReturnInput = {
  returnType: 'GSTR-3B',
  dueDate: '2026-10-20',
  filingDate: '2026-10-30',
  nilReturn: false,
  priorYearTurnover: 10_000_000,
  cashTaxPaidLate: 100_000,
}

describe('late fee and interest', () => {
  it('charges ₹50/day split CGST/SGST plus 18% interest', () => {
    const r = calculateLateReturn(base, '2026-12-13')
    expect(r.daysLate).toBe(10)
    expect(r.lateFee).toBe(500)
    expect(r.lateFeeCgst + r.lateFeeSgst).toBe(500)
    expect(r.interest).toBe(Math.round(100_000 * 0.18 * 10 / 365))
  })
  it('caps by prior-year turnover band', () => {
    const late = { ...base, filingDate: '2027-06-20' }
    expect(calculateLateReturn(late, '2027-06-20').lateFee).toBe(2_000)
    expect(calculateLateReturn({ ...late, priorYearTurnover: 30_000_000 }, '2027-06-20').lateFee).toBe(5_000)
    expect(calculateLateReturn({ ...late, priorYearTurnover: 80_000_000 }, '2027-06-20').lateFee).toBe(10_000)
  })
  it('uses ₹20/day capped at ₹500 for nil returns, with no interest', () => {
    const r = calculateLateReturn({ ...base, nilReturn: true, filingDate: '2026-12-20' }, '2026-12-20')
    expect(r.lateFee).toBe(500)
    expect(r.interest).toBe(0)
    expect(calculateLateReturn({ ...base, nilReturn: true }, '2026-12-13').lateFee).toBe(200)
  })
  it('caps GSTR-9 at a percentage of state turnover', () => {
    const r = calculateLateReturn({ ...base, returnType: 'GSTR-9', dueDate: '2025-12-31', filingDate: '2026-12-31', priorYearTurnover: 30_000_000, cashTaxPaidLate: 0 }, '2026-12-31')
    expect(r.lateFee).toBe(Math.min(365 * 100, 30_000_000 * 0.0004))
  })
  it('caps GSTR-4 at ₹2,000', () => {
    const r = calculateLateReturn({ ...base, returnType: 'GSTR-4', dueDate: '2026-06-30', filingDate: '2026-12-01' }, '2026-12-13')
    expect(r.lateFee).toBe(2_000)
  })
  it('is zero when filed on time', () => {
    const r = calculateLateReturn({ ...base, filingDate: base.dueDate }, '2026-12-13')
    expect(r.total).toBe(0)
  })
  it('flags the three-year time-bar', () => {
    expect(isTimeBarred('2023-10-20', '2026-10-21')).toBe(true)
    expect(isTimeBarred('2023-10-20', '2026-10-20')).toBe(false)
  })
  it('closes GSTR-1, 3B and 4 on 30 November after the year from 1 April 2027 (Act 26 of 2026)', () => {
    expect(lastFilingDate('2024-01-20', 'GSTR-3B')).toBe('2027-01-20') // 3 years ends before the Act starts
    expect(lastFilingDate('2024-04-20', 'GSTR-3B')).toBe('2027-03-31') // March 2024
    expect(lastFilingDate('2026-04-20', 'GSTR-3B')).toBe('2027-03-31') // March 2026
    expect(lastFilingDate('2026-05-20', 'GSTR-3B')).toBe('2027-11-30') // April 2026
    expect(lastFilingDate('2027-04-11', 'GSTR-1')).toBe('2027-11-30') // March 2027
    expect(lastFilingDate('2026-06-30', 'GSTR-4')).toBe('2027-03-31') // FY 2025-26
    expect(lastFilingDate('2025-12-31', 'GSTR-9')).toBe('2028-12-31') // Sec 44 unchanged
    expect(isTimeBarred('2026-04-20', '2027-03-31')).toBe(false)
    expect(isTimeBarred('2026-04-20', '2027-04-01')).toBe(true)
  })
  it('flags the GSTR-3B late-fee relief only for due dates from 1 April 2027 and never deducts it', () => {
    expect(calculateLateReturn(base, '2026-12-13').lateFeeReliefApplies).toBe(false)
    const may = { ...base, dueDate: '2027-05-20', filingDate: '2027-05-30' }
    const r = calculateLateReturn(may, '2027-06-01')
    expect(r.lateFee).toBe(500)
    expect(r.lateFeeReliefApplies).toBe(true)
    expect(calculateLateReturn({ ...may, filingDate: '2027-06-01' }, '2027-06-01').lateFeeReliefApplies).toBe(false)
    expect(calculateLateReturn({ ...may, returnType: 'GSTR-1' }, '2027-06-01').lateFeeReliefApplies).toBe(false)
  })
  it('sums exposure across returns', () => {
    const s = summariseExposure([base, { ...base, returnType: 'GSTR-1', cashTaxPaidLate: 0 }], '2026-12-13')
    expect(s.totalLateFee).toBe(1_000)
    expect(s.total).toBe(s.totalLateFee + s.totalInterest)
  })
})
