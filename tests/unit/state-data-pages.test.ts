import { describe, expect, it } from 'vitest'
import { INDIAN_STATES } from '@/lib/constants/india'
import { stateSlug } from '@/lib/content/state-compliance'
import {
  getAllPtStates,
  getPublishedPtState,
  getPublishedPtStates,
  isPublishable as ptPublishable,
  ptDescription,
  ptTitle,
  type PtStateEntry,
} from '@/lib/content/professional-tax'
import {
  getAllMinimumWageStates,
  getPublishedMinimumWageStates,
  isPublishable as mwPublishable,
  minimumWageDescription,
  type MinimumWageEntry,
} from '@/lib/content/minimum-wage'
import { withSiteSuffix } from '@/lib/seo/site'

describe('professional-tax.json', () => {
  const all = getAllPtStates()

  it('has one entry per state/UT with a matching slug', () => {
    expect(all.map((e) => e.state).sort()).toEqual([...INDIAN_STATES].sort())
    for (const e of all) expect(e.slug).toBe(stateSlug(e.state))
  })

  it('publishes exactly the verified entries', () => {
    expect(getPublishedPtStates().map((e) => e.slug)).toEqual(all.filter((e) => e.verified).map((e) => e.slug))
  })

  it('leaves states with conflicting repo data unpublished', () => {
    for (const slug of ['tamil-nadu', 'kerala', 'bihar', 'punjab', 'chhattisgarh', 'goa']) {
      expect(getPublishedPtState(slug), slug).toBeNull()
    }
    expect(getPublishedPtState('maharashtra')).not.toBeNull()
  })

  it('shows the West Bengal slabs in force from 1 October 2026', () => {
    const wb = getPublishedPtState('west-bengal')!
    expect(wb.effective_date).toBe('2026-10-01')
    expect(wb.slabs.map((s) => s.tax)).toEqual([
      'Nil', 'Rs 100 a month', 'Rs 140 a month', 'Rs 170 a month', 'Rs 208 a month',
    ])
    expect(ptDescription(wb)).toContain('nil up to Rs 20,000 a month')
  })

  it('keeps titles and descriptions within search limits', () => {
    for (const e of getPublishedPtStates()) {
      expect(withSiteSuffix(ptTitle(e)).length, e.slug).toBeLessThanOrEqual(60)
      expect(ptDescription(e).length, e.slug).toBeLessThanOrEqual(155)
    }
  })

  it('refuses to publish a verified entry with missing fields', () => {
    const base = all.find((e) => e.slug === 'maharashtra')!
    expect(ptPublishable(base)).toBe(true)
    expect(ptPublishable({ ...base, source_url: null } as PtStateEntry)).toBe(false)
    expect(ptPublishable({ ...base, slabs: [] } as PtStateEntry)).toBe(false)
    expect(ptPublishable({ ...base, verified: false } as PtStateEntry)).toBe(false)
  })
})

describe('minimum-wage.json', () => {
  const all = getAllMinimumWageStates()

  it('has one unverified entry per state/UT', () => {
    expect(all.map((e) => e.state).sort()).toEqual([...INDIAN_STATES].sort())
    expect(getPublishedMinimumWageStates()).toEqual([])
  })

  it('publishes an entry once rates, source and dates are filled in', () => {
    const filled: MinimumWageEntry = {
      ...all[0],
      verified: true,
      rates: [{ category: 'Unskilled', daily: 100 }],
      source_url: 'https://example.gov.in/notification.pdf',
      effective_date: '2026-10-01',
      last_verified: '2026-11-29',
    }
    expect(mwPublishable(filled)).toBe(true)
    expect(mwPublishable({ ...filled, effective_date: null })).toBe(false)
    expect(mwPublishable({ ...filled, rates: [{ category: 'Unskilled' }] })).toBe(false)
    for (const e of all) expect(minimumWageDescription(e).length).toBeLessThanOrEqual(155)
  })
})
