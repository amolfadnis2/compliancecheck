import { describe, it, expect } from 'vitest'
import { acquisitionColumns, deriveChannel, sanitizeAcquisition, submissionMeta } from '@/lib/persistence/acquisition'
import { aggregatePeers, MIN_PEERS, type PeerRow } from '@/lib/benchmarks/peer-averages'

describe('sanitizeAcquisition', () => {
  it('keeps only whitelisted keys, trims and caps length', () => {
    const out = sanitizeAcquisition({ utm_source: ' linkedin ', email: 'a@b.c', gclid: 'abc', partner_link: true, landing_path: 'x'.repeat(500) })
    expect(out).toEqual({ utm_source: 'linkedin', partner_link: true, landing_path: 'x'.repeat(200) })
  })
  it('ignores garbage', () => {
    expect(sanitizeAcquisition('nope')).toEqual({})
    expect(sanitizeAcquisition(null)).toEqual({})
  })
})

describe('deriveChannel', () => {
  it.each([
    [{}, false, 'direct'],
    [{ gclid: true }, false, 'paid_search'],
    [{ utm_medium: 'cpc' }, false, 'paid_search'],
    [{ partner_link: true }, false, 'partner'],
    [{}, true, 'partner'],
    [{ referrer_host: 'www.google.com' }, false, 'organic'],
    [{ referrer_host: 'www.linkedin.com' }, false, 'social'],
    [{ utm_medium: 'email' }, false, 'email'],
    [{ entry_source: 'blog' }, false, 'organic'],
    [{ referrer_host: 'someblog.in' }, false, 'other'],
  ] as const)('%j (partner=%s) -> %s', (a, partner, channel) => {
    expect(deriveChannel(a as Record<string, string | boolean>, partner)).toBe(channel)
  })
})

describe('submissionMeta', () => {
  it('adds versions and acquisition for an assessment type', () => {
    const meta = submissionMeta('dpdp', { acquisition: { utm_medium: 'cpc' } })
    expect(meta.scoring_version).toBe('1')
    expect(meta.question_set_version).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(meta.channel).toBe('paid_search')
    expect(acquisitionColumns(undefined).channel).toBe('direct')
  })
  it('has no question set for calculators', () => {
    expect(submissionMeta('gratuity_calculator', {}).question_set_version).toBeNull()
  })
})

describe('peer averages pool by scoring_version', () => {
  const rows = (n: number, version: string | null, score: number): PeerRow[] =>
    Array.from({ length: n }, (_, i) => ({ id: `${version}-${i}`, overall_score: score, scores: {}, scoring_version: version }))

  it('uses only the current version once it has enough rows', () => {
    const r = aggregatePeers([...rows(MIN_PEERS, '2', 80), ...rows(MIN_PEERS, '1', 20)], { scoringVersion: '2' })
    expect(r?.overallAverage).toBe(80)
  })
  it('pools every version while the current one is too small', () => {
    const r = aggregatePeers([...rows(2, '2', 80), ...rows(MIN_PEERS, null, 20)], { scoringVersion: '2' })
    expect(r?.sampleSize).toBe(MIN_PEERS + 2)
  })
})
