import { describe, expect, it } from 'vitest'
import { ASSESSMENT_SLUGS, classifyPath, deriveEntrySource } from '@/lib/analytics/entry-source'
import { ASSESSMENT_META } from '@/lib/seo/assessment-meta'

describe('classifyPath', () => {
  it('buckets in-site paths', () => {
    expect(classifyPath('/')).toBe('home')
    expect(classifyPath('/blog')).toBe('blog')
    expect(classifyPath('/blog/posh-act-icc-requirements')).toBe('blog')
    expect(classifyPath('/guides/labour-codes')).toBe('blog')
    expect(classifyPath('/professional-tax/maharashtra')).toBe('blog')
    expect(classifyPath('/calculator/gratuity')).toBe('calculator')
    expect(classifyPath('/calculators/compliance-penalty-calculator')).toBe('calculator')
    expect(classifyPath('/how-it-works')).toBe('other')
    expect(classifyPath('/blogger')).toBe('other')
  })
})

describe('deriveEntrySource', () => {
  it('prefers an explicit ?src= value', () => {
    expect(deriveEntrySource({ src: 'blog', previousPath: '/' })).toBe('blog')
    expect(deriveEntrySource({ src: 'CALCULATOR' })).toBe('calculator')
  })
  it('ignores unknown src values', () => {
    expect(deriveEntrySource({ src: 'newsletter', previousPath: '/' })).toBe('home')
  })
  it('falls back to the previous in-site path, then the referrer', () => {
    expect(deriveEntrySource({ previousPath: '/calculator/ctc' })).toBe('calculator')
    expect(deriveEntrySource({ externalReferrer: 'www.bing.com' })).toBe('other')
    expect(deriveEntrySource({})).toBe('direct')
  })
})

describe('ASSESSMENT_SLUGS', () => {
  it('matches the assessmentRoute in ASSESSMENT_META for all 7 assessments', () => {
    for (const meta of ASSESSMENT_META) {
      expect(ASSESSMENT_SLUGS[meta.type]).toBe(meta.assessmentRoute)
    }
    expect(Object.keys(ASSESSMENT_SLUGS)).toHaveLength(ASSESSMENT_META.length)
  })
})
