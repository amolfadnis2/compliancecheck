import { describe, it, expect } from 'vitest'
import {
  RULES_2026_27 as R,
  computeTax,
  regimeBreakEven,
  slabTax,
  val,
  hraExemption,
  pfForMonth,
  ptForMonth,
  esiForMonth,
  gratuityAfter,
  giftPerquisite,
  carPerquisite,
  mealTaxable,
  deemedWages,
  computeOffer,
  ctcOnlyStructure,
  formatInr,
  EMPTY_OFFER,
  EMPTY_SHARED,
  type OfferInput,
} from '@/lib/calculators/offer-compare'
import { statutoryWages } from '@/lib/calculators/wage-definition'

const newTax = (t: number) => computeTax(t, 'new', R)
const oldTax = (t: number) => computeTax(t, 'old', R)

describe('1-6. New regime (s.202)', () => {
  it('1: taxable 12,00,000 → slab 60,000, rebate 60,000, total 0', () => {
    const t = newTax(1200000)
    expect(t.slabTax).toBe(60000)
    expect(t.rebate).toBe(60000)
    expect(t.total).toBe(0)
  })
  it('2: taxable 12,10,000 → slab 61,500, after marginal relief 10,000, + cess = 10,400', () => {
    const t = newTax(1210000)
    expect(t.slabTax).toBe(61500)
    expect(t.taxAfterRebate).toBe(10000)
    expect(t.total).toBe(10400)
  })
  it('3: taxable 12,50,000 → slab 67,500, after relief 50,000, total 52,000', () => {
    const t = newTax(1250000)
    expect(t.slabTax).toBe(67500)
    expect(t.taxAfterRebate).toBe(50000)
    expect(t.total).toBe(52000)
  })
  it('4: taxable 20,00,000 → 2,00,000 + cess = 2,08,000', () => {
    const t = newTax(2000000)
    expect(t.taxAfterRebate).toBe(200000)
    expect(t.total).toBe(208000)
  })
  it('5: taxable 24,00,000 → 3,00,000 + cess = 3,12,000', () => {
    const t = newTax(2400000)
    expect(t.taxAfterRebate).toBe(300000)
    expect(t.total).toBe(312000)
  })
  it('6: taxable 51,00,000 → slab 11,10,000; tax + surcharge after relief 11,80,000; + cess = 12,27,200', () => {
    const t = newTax(5100000)
    expect(t.slabTax).toBe(1110000)
    expect(t.taxAfterRebate + t.surcharge).toBe(1180000)
    expect(t.surchargeRelief).toBe(41000)
    expect(t.total).toBe(1227200)
  })
})

describe('7. Old regime', () => {
  it('taxable 5,00,000 → 0 (rebate)', () => expect(oldTax(500000).total).toBe(0))
  it('taxable 10,00,000 → 1,12,500 + cess = 1,17,000', () => {
    expect(oldTax(1000000).taxAfterRebate).toBe(112500)
    expect(oldTax(1000000).total).toBe(117000)
  })
  it('taxable 12,50,000 → 1,87,500 + cess = 1,95,000', () => {
    expect(oldTax(1250000).taxAfterRebate).toBe(187500)
    expect(oldTax(1250000).total).toBe(195000)
  })
  it('no marginal relief: Rs 10 above 5 lakh loses the whole rebate', () => {
    expect(oldTax(500010).taxAfterRebate).toBe(12502)
  })
})

describe('8. Regime break-even', () => {
  it('gross 15,00,000: new-regime taxable 14,25,000 → slab 93,750; break-even 5,43,750', () => {
    expect(slabTax(1425000, val(R, 'newRegime.slabs'))).toBe(93750)
    expect(regimeBreakEven(1500000, R)).toBe(543750)
  })
  it('gross 20,00,000 → 7,08,333', () => expect(regimeBreakEven(2000000, R)).toBe(708333))
  it('gross 25,00,000 → 8,00,000', () => expect(regimeBreakEven(2500000, R)).toBe(800000))
})

describe('9. HRA exemption', () => {
  const p = { basicDa: 600000, hraReceived: 360000, rentPaid: 420000 }
  it('Pune (50% city): exempt 3,00,000', () => expect(hraExemption({ ...p, city: 'pune' }, R)).toBe(300000))
  it('40% rule would give 2,40,000', () => expect(hraExemption({ ...p, city: 'jaipur' }, R)).toBe(240000))
  it('never negative when rent is low', () => expect(hraExemption({ ...p, rentPaid: 10000, city: 'pune' }, R)).toBe(0))
})

describe('10. PF with the ceiling change on 17-Sep-2026', () => {
  it('capped, basic ≥ 25,000/month, April 2026 joiner, full year → 29,360', () => {
    const months = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3]
    const total = months.reduce((a, m) => a + pfForMonth(m < 4 ? 2027 : 2026, m, 30000, 'ceiling', R).employee, 0)
    expect(pfForMonth(2026, 9, 30000, 'ceiling', R).employee).toBe(960 + 1400)
    expect(total).toBe(5 * 1800 + 960 + 1400 + 6 * 3000)
    expect(total).toBe(29360)
  })
  it('same result through computeOffer (Year 1)', () => {
    const r = computeOffer({ ...EMPTY_OFFER, basic: 360000, special: 240000 }, EMPTY_SHARED, R)
    expect(r.year1.employee.pf).toBe(29360)
    expect(r.steady.employee.pf).toBe(36000)
  })
  it("'actual' basis ignores the ceiling; EPS stays capped", () => {
    const p = pfForMonth(2026, 10, 40000, 'actual', R)
    expect(p.employee).toBe(4800)
    expect(p.eps).toBe(Math.round(25000 * 0.0833))
  })
})

describe('11. Maharashtra professional tax', () => {
  const year = (gross: number, g: 'male' | 'female') =>
    Math.min([4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3].reduce((a, m) => a + ptForMonth('MH', gross, g, m, R), 0), val(R, 'pt.annualCap'))
  it('man, 50,000/month, full year → 2,500 (11 x 200 + 300 in February)', () => expect(year(50000, 'male')).toBe(2500))
  it('woman, 20,000/month → 0', () => expect(year(20000, 'female')).toBe(0))
  it('man, 9,000/month → 175 a month', () => expect(ptForMonth('MH', 9000, 'male', 5, R)).toBe(175))
  it('states with no PT → 0', () => expect(ptForMonth('DL', 90000, 'male', 2, R)).toBe(0))
})

describe('12. Perquisites', () => {
  it('gifts 14,999 → 0; 15,000 → all 15,000 taxable', () => {
    expect(giftPerquisite(14999, R)).toBe(0)
    expect(giftPerquisite(15000, R)).toBe(15000)
  })
  it('car: small/EV 5,000, large 7,000, driver +3,000 a month', () => {
    expect(carPerquisite('ev', false, 12, R)).toBe(60000)
    expect(carPerquisite('large', true, 12, R)).toBe(120000)
  })
  it('meal card 5,000/month: old regime taxes only the part above 200 x 22; new regime conservative taxes all', () => {
    expect(mealTaxable(5000, 12, 'old', true, R)).toBe(600 * 12)
    expect(mealTaxable(5000, 12, 'new', true, R)).toBe(60000)
    expect(mealTaxable(5000, 12, 'new', false, R)).toBe(7200)
  })
})

describe('Other statutory pieces', () => {
  it('ESI: 0.75% / 3.25% at 21,000; nothing above', () => {
    expect(esiForMonth(20000, R)).toEqual({ employee: 150, employer: 650 })
    expect(esiForMonth(21001, R)).toEqual({ employee: 0, employer: 0 })
  })
  it('gratuity: 15/26 x wages x years, capped at 20 lakh', () => {
    expect(gratuityAfter(26000, 5, R)).toBe(75000)
    expect(gratuityAfter(1000000, 30, R)).toBe(2000000)
  })
  it('Labour Codes 50% rule matches the site-wide statutoryWages() helper', () => {
    for (const [b, t] of [[20000, 60000], [40000, 60000], [30000, 60000], [10000, 10000]]) {
      expect(deemedWages(b, t, R)).toBe(statutoryWages(b, t).wages)
    }
    expect(deemedWages(20000, 60000, R)).toBe(30000)
  })
  it('Indian digit grouping', () => expect(formatInr(1234567)).toBe('₹12,34,567'))
})

describe('CTC-only mode', () => {
  it('fills basic 50% of fixed, HRA 50% of basic in Pune, rest special', () => {
    const s = ctcOnlyStructure({ ...EMPTY_OFFER, mode: 'ctc_only', ctc: 1200000, joiningDate: '2026-10-01' }, R)
    expect(s.basic).toBe(600000)
    expect(s.hra).toBe(300000)
    expect(s.employerPf).toBe(3000 * 12)
    expect(s.gratuity).toBe(28860)
    expect(s.basic + s.hra + s.special + s.employerPf + s.gratuity).toBeCloseTo(1200000, 2)
    expect(s.assumed).toContain('basic')
  })
  it('HRA 40% outside the 8 cities', () => {
    const s = ctcOnlyStructure({ ...EMPTY_OFFER, mode: 'ctc_only', ctc: 1200000, city: 'noida' }, R)
    expect(s.hra).toBe(240000)
  })
})

describe('Monthly in-hand', () => {
  it('excludes LTA (paid on claim) but the annual figure includes it', () => {
    const base = { ...EMPTY_OFFER, basic: 600000, hra: 300000, special: 240000, joiningDate: '2027-04-01' }
    const a = computeOffer(base, EMPTY_SHARED, R)
    const b = computeOffer({ ...base, lta: 60000 }, EMPTY_SHARED, R)
    expect(b.steady.monthlyGross).toBe(a.steady.monthlyGross)
    expect(b.steady.inHand.new).toBeGreaterThan(a.steady.inHand.new)
  })
  it('equals monthly gross − PF − ESI − PT − TDS on fixed pay', () => {
    const r = computeOffer({ ...EMPTY_OFFER, basic: 600000, hra: 300000, special: 400000, joiningDate: '2027-04-01' }, EMPTY_SHARED, R)
    const st = r.steady
    const g = st.bestRegime
    expect(r.monthlyInHand).toBeCloseTo((st.monthlyGross * 12 - st.employee.pf - st.employee.esi - st.employee.pt - st.fixedOnlyTax[g].total) / 12, 1)
  })
})

describe('Offer-level warnings', () => {
  it('flags the Labour Codes 50% rule and raises PF wages', () => {
    const r = computeOffer({ ...EMPTY_OFFER, basic: 240000, special: 960000, pfBasis: 'actual' }, EMPTY_SHARED, R)
    expect(r.labourCodeUplift).toBe(true)
    expect(r.pfWageMonthly).toBe(50000)
    expect(r.warnings.map((w) => w.code)).toContain('LABOUR_CODE_50')
  })
  it('rejects a PF opt-out when wages are under the ceiling', () => {
    const r = computeOffer({ ...EMPTY_OFFER, basic: 120000, special: 120000, pfOptOut: true }, EMPTY_SHARED, R)
    expect(r.warnings.map((w) => w.code)).toContain('PF_OPT_OUT_INVALID')
    expect(r.steady.employee.pf).toBeGreaterThan(0)
  })
  it('marks unverified PT states', () => {
    const r = computeOffer({ ...EMPTY_OFFER, city: 'bengaluru', basic: 600000, special: 600000 }, EMPTY_SHARED, R)
    expect(r.ptStatus).toBe('unverified')
  })
})

// ---------------------------------------------------------------------------
// Property checks
// ---------------------------------------------------------------------------

function offerFor(ctc: number, city: OfferInput['city'] = 'pune'): OfferInput {
  return { ...EMPTY_OFFER, mode: 'ctc_only', ctc, city, variable: { targetPct: 0.1, expectedPayoutPct: 1, payoutMonth: 6 } }
}

const CTCS = Array.from({ length: 120 }, (_, i) => 200000 + i * 50000) // 2L .. 61.5L

describe('Properties', () => {
  it('in-hand ≤ cash gross, and tax is never negative (both regimes, both views)', () => {
    for (const ctc of CTCS) {
      for (const city of ['pune', 'delhi', 'bengaluru', 'noida'] as const) {
        const r = computeOffer(offerFor(ctc, city), { ...EMPTY_SHARED, monthlyRent: 20000, sec80cOther: 50000 }, R)
        for (const p of [r.year1, r.steady]) {
          const gross = p.income.fixedCash + p.income.variableExpected + p.income.oneTime
          for (const reg of ['old', 'new'] as const) {
            expect(p.tax[reg].total).toBeGreaterThanOrEqual(0)
            expect(p.inHand[reg]).toBeLessThanOrEqual(gross)
          }
        }
      }
    }
  })

  it('more taxable income never means less tax', () => {
    for (const reg of ['old', 'new'] as const) {
      let prev = -1
      for (let t = 0; t <= 60000000; t += t < 3000000 ? 1000 : 50000) {
        const tax = computeTax(t, reg, R).total
        expect(tax).toBeGreaterThanOrEqual(prev)
        prev = tax
      }
    }
  })

  /*
   * Post-tax income: the law's marginal relief caps TAX at the extra income,
   * and 4% cess is then added on top. So just above Rs 12 lakh (new regime)
   * and the surcharge thresholds, Rs 100 more income can mean up to Rs 4 more
   * cess plus Rs 10 rounding. That is the law, not a bug: we allow exactly
   * that, and nothing more. The one exception is the old regime's rebate
   * cliff at Rs 5 lakh, which has no marginal relief by law (checked below).
   */
  it('post-tax income never falls by more than cess on the step + Rs 10 rounding', () => {
    const cess = val(R, 'tax.cess')
    for (const reg of ['old', 'new'] as const) {
      let prevNet = 0
      let prevT = 0
      for (let t = 0; t <= 60000000; t += t < 3000000 ? 1000 : 50000) {
        const net = t - computeTax(t, reg, R).total
        const crossesOldCliff = reg === 'old' && prevT <= 500000 && t > 500000
        if (t > 0 && !crossesOldCliff) expect(net).toBeGreaterThanOrEqual(prevNet - cess * (t - prevT) - 10)
        prevNet = net
        prevT = t
      }
    }
  })

  it('old regime: the Rs 5 lakh rebate cliff is the only bigger drop, and it is at most the rebate + cess', () => {
    const drop = (500000 - oldTax(500000).total) - (501000 - oldTax(501000).total)
    expect(drop).toBeGreaterThan(0)
    expect(drop).toBeLessThanOrEqual(12500 * 1.04 + 10)
  })

  it('higher CTC never gives lower steady-state in-hand pay (beyond the same cess band)', () => {
    let prev = -Infinity
    for (const ctc of CTCS) {
      const r = computeOffer(offerFor(ctc), EMPTY_SHARED, R)
      const inHand = r.steady.inHand[r.steady.bestRegime]
      expect(inHand).toBeGreaterThanOrEqual(prev - 0.04 * 50000 - 10)
      prev = inHand
    }
  })
})
