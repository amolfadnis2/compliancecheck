import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/analytics/tracking', () => ({ trackEvent: vi.fn() }))

import rulesJson from '@/lib/calculators/offer-compare/rules/in-2026-27.json'
import { parseRuleSet } from '@/lib/calculators/offer-compare/rules-schema'
import { RULES_2026_27, val } from '@/lib/calculators/offer-compare'
import { FALLBACK_PARAMS } from '@/lib/calculators/epf'
import { ctcBand, sanitizeOfferProps, track, OFFER_EVENTS } from '@/lib/analytics/offer-compare-events'
import { trackEvent } from '@/lib/analytics/tracking'

const clone = () => JSON.parse(JSON.stringify(rulesJson))

describe('Rule set validation (zod)', () => {
  it('the bundled 2026-27 file is valid', () => {
    expect(() => parseRuleSet(rulesJson)).not.toThrow()
    expect(RULES_2026_27.ruleSetVersion).toBe('in-2026-27.1')
  })
  it('rejects a missing rule', () => {
    const bad = clone()
    delete bad.rules['tax.cess']
    expect(() => parseRuleSet(bad)).toThrow()
  })
  it('rejects a rate above 100%', () => {
    const bad = clone()
    bad.rules['tax.cess'].value = 4
    expect(() => parseRuleSet(bad)).toThrow()
  })
  it('rejects slabs that do not end open-ended', () => {
    const bad = clone()
    bad.rules['newRegime.slabs'].value.pop()
    expect(() => parseRuleSet(bad)).toThrow()
  })
  it('rejects an unknown status', () => {
    const bad = clone()
    bad.rules['tax.cess'].status = 'probably'
    expect(() => parseRuleSet(bad)).toThrow()
  })
  it('every rule has a source and a note', () => {
    for (const rule of Object.values(RULES_2026_27.rules)) {
      expect(rule.source.length).toBeGreaterThan(3)
      expect(rule.note.length).toBeGreaterThan(3)
    }
  })
  it('the meal-voucher rule is marked disputed (so the UI shows its note)', () => {
    expect(RULES_2026_27.rules['perquisites.meals'].status).toBe('disputed')
  })
  it('PF ceiling agrees with the PF calculator (single source check)', () => {
    const seg = val(RULES_2026_27, 'pf.wageCeiling')
    const epf = FALLBACK_PARAMS.pfCeiling ?? null
    expect(seg[seg.length - 1]).toMatchObject({ from: '2026-09-17', amount: 25000 })
    if (epf) expect(epf[epf.length - 1].v).toBe(25000)
  })
})

describe('Analytics whitelist (privacy rule)', () => {
  it('drops salary, company, rent, email and free text', () => {
    const out = sanitizeOfferProps({
      ctc: 1850000,
      ctc_band: '10-20L',
      company: 'Acme Pvt Ltd',
      rent: 25000,
      email: 'a@b.com',
      city: 'pune',
      offer_count: 2,
      regime_winner: 'new',
      mode: 'compare',
      note: 'I hate my boss',
    })
    expect(out).toEqual({ ctc_band: '10-20L', city: 'pune', offer_count: 2, regime_winner: 'new', mode: 'compare' })
  })
  it('drops allowed keys with unsafe values (free text, numbers, out-of-range)', () => {
    expect(sanitizeOfferProps({ city: 'Acme Pvt Ltd, Pune', ctc_band: 1850000, offer_count: 9, regime_winner: 'maybe' })).toEqual({})
  })
  it('ctcBand never returns the number itself', () => {
    expect(ctcBand(1850000)).toBe('10-20L')
    expect(ctcBand(12000000)).toBe('1Cr+')
  })
  it('track() sends only sanitised properties', () => {
    track(OFFER_EVENTS.RESULTS_VIEWED, { offer_count: 2, basic: 600000 })
    expect(trackEvent).toHaveBeenCalledWith('offer_results_viewed', { offer_count: 2 })
  })
  it('every event name starts with offer_', () => {
    for (const name of Object.values(OFFER_EVENTS)) expect(name.startsWith('offer_')).toBe(true)
  })
})
