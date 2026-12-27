import { describe, it, expect } from 'vitest'
import { cleanSource } from '@/lib/assessments/auto-dealer/source-label'
import { AUTO_DEALER_ALL_QUESTIONS, computeAutoDealerResults, generateAutoDealerPdf } from '@/lib/pdf/auto-dealer-report'
import { checkRules } from '../utils/law-references'

const questions = AUTO_DEALER_ALL_QUESTIONS.filter((q) => q.phase > 1)

describe('cleanSource', () => {
  it.each([
    ['Research §4.2, ESI Act 1948 §2A', 'ESI Act 1948 §2A'],
    ['Research §4.8 / §6, PIB PRID 2164587 (22 Sep 2025)', 'PIB PRID 2164587 (22 Sep 2025)'],
    ['Research §9.6 (flag), CGST Act §17(5)', 'CGST Act §17(5)'],
    ['Research §6 (HSRP retro-fit), MV Act §41', 'MV Act §41'],
    ['ESI Act 1948 §2A', 'ESI Act 1948 §2A'],
  ])('%s', (saved, shown) => {
    expect(cleanSource(saved)).toBe(shown)
  })
})

describe('Auto Dealer sources', () => {
  it('covers all 100 questions', () => {
    expect(questions).toHaveLength(100)
  })

  it('none carries an internal research note', () => {
    expect(questions.filter((q) => /Research|PRD §/.test(q.source)).map((q) => q.id)).toEqual([])
  })

  it('each names a law, notification or guideline, or says "Good practice"', () => {
    const named = /\b(Acts?|Code|Rules?|Regulations|Scheme|Notification|Guidelines?|G\.?S\.?R\.?|directions)\b|^Good practice/
    expect(questions.filter((q) => !named.test(q.source)).map((q) => `${q.id}: ${q.source}`)).toEqual([])
  })

  it('none relies only on a replaced Act', () => {
    expect(checkRules(Object.fromEntries(questions.map((q) => [q.id, { governmentRef: q.source }])))).toEqual([])
  })
})

describe('gaps saved before the clean-up', () => {
  it('print in the PDF without the internal prefix', () => {
    const responses = Object.fromEntries(questions.map((q) => [q.id, 'no']))
    const r = computeAutoDealerResults({ responses, price_tier: null })
    expect(r.gapAnalysis.length).toBeGreaterThan(0)
    const bytes = generateAutoDealerPdf({
      ...r,
      assessmentId: 'abcdef12-0000',
      email: 'a@b.c',
      fullName: null,
      companyName: 'Demo Motors',
      labourRegime: 'new',
      gapAnalysis: r.gapAnalysis.map((g) => ({ ...g, source: `Research §4.2, ${g.source}` })),
      generatedAt: '27 December 2026',
    })
    const text = new TextDecoder('latin1').decode(bytes)
    expect(text).toContain('Demo Motors')
    expect(text).not.toContain('Research')
  })

  it('the GST rate questions give the flat 40% rate, not 28% plus cess', () => {
    for (const id of ['AD_P2_019', 'AD_P2_019B']) {
      const q = questions.find((x) => x.id === id)!
      expect(q.text).toContain('40%')
      expect(q.text + q.helpText).not.toContain('28%')
    }
  })
})
