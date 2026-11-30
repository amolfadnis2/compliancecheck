/**
 * Acquisition + versioning columns written on every assessment row
 * (migration 20261130000500). Server-only, pure.
 *
 * `acquisition` comes from the browser (getAcquisition in
 * lib/analytics/entry-source.ts), so it is whitelisted and length-capped
 * here and never trusted for anything but reporting. No PII.
 */

import { ASSESSMENT_LAST_REVIEWED, type AssessmentType } from '@/lib/constants/assessment-types'
import { SCORING_VERSIONS, type ScoredType } from '@/lib/assessments/scoring-versions'

export const CHANNELS = ['organic', 'paid_search', 'partner', 'direct', 'social', 'email', 'other'] as const
export type Channel = (typeof CHANNELS)[number]

export interface AcquisitionColumns {
  acquisition: Record<string, string | boolean>
  channel: Channel
}

const TEXT_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'referrer_host', 'landing_path', 'entry_source'] as const
const BOOL_KEYS = ['gclid', 'partner_link'] as const

const SEARCH_HOSTS = /(^|\.)(google|bing|duckduckgo|yahoo|ecosia|yandex|baidu)\./i
const SOCIAL_HOSTS = /(^|\.)(linkedin|lnkd|facebook|fb|instagram|t\.co|x\.com|twitter|whatsapp|wa\.me|reddit|youtube|quora)(\.|$)/i

export function sanitizeAcquisition(raw: unknown): Record<string, string | boolean> {
  if (!raw || typeof raw !== 'object') return {}
  const r = raw as Record<string, unknown>
  const out: Record<string, string | boolean> = {}
  for (const k of TEXT_KEYS) {
    const v = r[k]
    if (typeof v === 'string' && v.trim() !== '') out[k] = v.trim().slice(0, 200)
  }
  for (const k of BOOL_KEYS) if (r[k] === true) out[k] = true
  return out
}

export function deriveChannel(a: Record<string, string | boolean>, isPartnerSubmission = false): Channel {
  const medium = typeof a.utm_medium === 'string' ? a.utm_medium.toLowerCase() : ''
  const source = typeof a.utm_source === 'string' ? a.utm_source.toLowerCase() : ''
  const host = typeof a.referrer_host === 'string' ? a.referrer_host : ''
  if (isPartnerSubmission || a.partner_link === true || medium === 'partner') return 'partner'
  if (a.gclid === true || ['cpc', 'ppc', 'paid', 'paidsearch', 'paid_search', 'sem'].includes(medium)) return 'paid_search'
  if (medium === 'email' || source === 'newsletter') return 'email'
  if (medium === 'social' || SOCIAL_HOSTS.test(host) || SOCIAL_HOSTS.test(source)) return 'social'
  if (medium === 'organic' || SEARCH_HOSTS.test(host) || a.entry_source === 'blog') return 'organic'
  if (!host && !source && !medium) return 'direct'
  return 'other'
}

export function acquisitionColumns(raw: unknown, isPartnerSubmission = false): AcquisitionColumns {
  const acquisition = sanitizeAcquisition(raw)
  return { acquisition, channel: deriveChannel(acquisition, isPartnerSubmission) }
}

/** Which question set and scorer produced a row (for comparable benchmarks). */
export function versionColumns(type: ScoredType): { question_set_version: string | null; scoring_version: string } {
  const reviewed = (ASSESSMENT_LAST_REVIEWED as Record<string, string | undefined>)[type as AssessmentType]
  return { question_set_version: reviewed ?? null, scoring_version: SCORING_VERSIONS[type] }
}

/** Everything Step 6 adds to an assessment insert, in one spread. */
export function submissionMeta(type: ScoredType, body: unknown, isPartnerSubmission = false) {
  const raw = body && typeof body === 'object' ? (body as Record<string, unknown>).acquisition : undefined
  return { ...versionColumns(type), ...acquisitionColumns(raw, isPartnerSubmission) }
}
