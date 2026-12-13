import { describe, it, expect } from 'vitest'
import {
  GST_QUESTIONS,
  calculateGstScore,
  generateGstActionItems,
  getApplicableGstQuestions,
  gstProfileFrom,
  type GstProfile,
} from '@/lib/assessments/gst-compliance-questions'
import { GST_COMPLIANCE_RULES } from '@/lib/assessments/gst-compliance-rules'
import { adaptGstCompliance } from '@/lib/pdf/report-data-adapter'

const regular: GstProfile = { registered: true, turnoverBand: '2cr_5cr', composition: false, ecommerce: false, interstateGoods: false }
const ids = (p: GstProfile) => getApplicableGstQuestions(p).map((q) => q.id)

describe('GST applicability', () => {
  it('unregistered businesses only see the registration and ownership checks', () => {
    expect(ids({ ...regular, registered: false })).toEqual(['reg_1', 'reg_2', 'rec_4'])
  })
  it('e-invoice and 9C questions only above Rs 5 crore; IRP 30-day only from Rs 10 crore', () => {
    expect(ids(regular)).not.toContain('inv_3')
    expect(ids(regular)).not.toContain('ann_2')
    expect(ids(regular)).toContain('ann_1')
    expect(ids({ ...regular, turnoverBand: '5cr_10cr' })).toEqual(expect.arrayContaining(['inv_3', 'ann_2']))
    expect(ids({ ...regular, turnoverBand: '5cr_10cr' })).not.toContain('inv_4')
    expect(ids({ ...regular, turnoverBand: '10cr_20cr' })).toContain('inv_4')
  })
  it('GSTR-9 questions are hidden up to Rs 2 crore', () => {
    expect(ids({ ...regular, turnoverBand: '1_5cr_2cr' })).not.toContain('ann_1')
  })
  it('composition dealers skip ITC and get CMP-08 / GSTR-4 checks', () => {
    const c = ids({ ...regular, composition: true })
    expect(c.some((id) => id.startsWith('itc_'))).toBe(false)
    expect(c).toEqual(expect.arrayContaining(['reg_5', 'ret_6']))
    expect(c).not.toContain('ret_1')
  })
  it('e-way bill and TCS questions follow the screening', () => {
    expect(ids({ ...regular, interstateGoods: true })).toContain('inv_5')
    expect(ids({ ...regular, ecommerce: true })).toContain('ret_5')
  })
  it('every question has a rule', () => {
    expect(GST_QUESTIONS.filter((q) => !GST_COMPLIANCE_RULES[q.id])).toEqual([])
  })
})

describe('GST scoring', () => {
  const all = (answer: string) => Object.fromEntries(getApplicableGstQuestions(regular).map((q) => [q.id, answer]))

  it('scores 100 for all yes and 0 for all no (0 is kept, not defaulted)', () => {
    expect(calculateGstScore(all('yes'), regular).overallScore).toBe(100)
    const zero = calculateGstScore(all('no'), regular)
    expect(zero.overallScore).toBe(0)
    expect(Object.values(zero.categoryScores).every((s) => s === 0)).toBe(true)
  })
  it('only scores applicable categories', () => {
    const r = calculateGstScore(all('yes'), { ...regular, registered: false })
    expect(Object.keys(r.categoryScores).sort()).toEqual(['rec', 'reg'])
  })
  it('turns "no" answers into action items, weight-3 first', () => {
    const items = generateGstActionItems({ ...all('yes'), itc_1: 'no', reg_4: 'no' }, regular)
    expect(items.map((i) => i.priority)).toEqual(['high', 'medium'])
    expect(items[0].text).toBe(GST_COMPLIANCE_RULES.itc_1.requirement)
  })
  it('parses the stored profile', () => {
    expect(gstProfileFrom({ gstRegistered: 'yes', gstTurnoverBand: '5cr_10cr', gstComposition: 'no', gstEcommerce: 'yes', gstInterstateGoods: 'no' }))
      .toEqual({ registered: true, turnoverBand: '5cr_10cr', composition: false, ecommerce: true, interstateGoods: false })
    expect(gstProfileFrom(undefined).turnoverBand).toBe('upto_40l')
  })
})

describe('GST report adapter', () => {
  it('builds action items with references and links for each gap', () => {
    const answers = { reg_1: 'yes', itc_1: 'no', ret_4: 'no' }
    const { overallScore, categoryScores } = calculateGstScore(answers, regular)
    const report = adaptGstCompliance({
      id: 'x', assessment_type: 'gst_compliance', overall_score: overallScore, category_scores: categoryScores,
      responses: { answers },
    })
    expect(report.actionItems.map((a) => a.questionId).sort()).toEqual(['itc_1', 'ret_4'])
    expect(report.actionItems.every((a) => a.governmentRef && a.officialLink)).toBe(true)
    expect(report.config.assessmentTitle).toBe('GST Compliance Health Check')
  })
})
