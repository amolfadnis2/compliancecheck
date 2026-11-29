/**
 * Minimum wages by state — powers /minimum-wage and /minimum-wage/[state].
 * Data: content/data/minimum-wage.json.
 *
 * Every entry starts `verified: false`, so nothing is published until real
 * rates from a state notification are entered (see
 * docs/blog-growth-build/04-data-entry-guide.md). Rates are revised during
 * the year, so each entry carries `effective_date` and
 * `next_revision_expected`.
 */

import data from '../../../content/data/minimum-wage.json'

export interface MinimumWageRate {
  /** e.g. "Unskilled", "Semi-skilled", "Skilled", "Highly skilled". */
  category: string
  /** Zone / area / scheduled employment, if the state splits rates that way. */
  zone?: string | null
  daily?: number | null
  monthly?: number | null
}

export interface MinimumWageEntry {
  state: string
  slug: string
  rates: MinimumWageRate[]
  includes_vda: boolean | null
  effective_date: string | null
  next_revision_expected: string | null
  notification_title: string | null
  source_url: string | null
  last_verified: string | null
  verified: boolean
  /** Editor note — never shown on the page. */
  verification_note: string | null
}

const ALL = (data as { states: MinimumWageEntry[] }).states

export function isPublishable(e: MinimumWageEntry): boolean {
  return (
    e.verified &&
    e.rates.length > 0 &&
    e.rates.every((r) => typeof r.daily === 'number' || typeof r.monthly === 'number') &&
    !!e.source_url &&
    !!e.effective_date &&
    !!e.last_verified
  )
}

export function getAllMinimumWageStates(): MinimumWageEntry[] {
  return ALL
}

export function getPublishedMinimumWageStates(): MinimumWageEntry[] {
  return ALL.filter(isPublishable)
}

export function getPublishedMinimumWageState(slug: string): MinimumWageEntry | null {
  return getPublishedMinimumWageStates().find((e) => e.slug === slug) ?? null
}

/** Page <title> (before the site suffix). */
export function minimumWageTitle(e: MinimumWageEntry): string {
  return `${e.state} Minimum Wages: Current Rates`
}

/** Meta description, under 155 characters. */
export function minimumWageDescription(e: MinimumWageEntry): string {
  return `Minimum wage rates in ${e.state} by skill category, with effective date, next revision and the official notification.`
}

export function formatRupees(n: number): string {
  return `Rs ${n.toLocaleString('en-IN')}`
}
