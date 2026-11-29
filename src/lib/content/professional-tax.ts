/**
 * Professional Tax by state — powers /professional-tax and
 * /professional-tax/[state]. Data: content/data/professional-tax.json.
 *
 * Only entries with `verified: true` that also pass `isPublishable` are
 * rendered or listed in the sitemap; every other state 404s. How to add or
 * verify a state: docs/blog-growth-build/04-data-entry-guide.md.
 */

import data from '../../../content/data/professional-tax.json'

export interface PtSlab {
  salary: string
  tax: string
}

export interface PtStateEntry {
  state: string
  slug: string
  applicable: boolean | null
  slabs: PtSlab[]
  annual_max: string | null
  frequency: string | null
  due_dates: string[]
  employer_registration: string | null
  penalty_summary: string | null
  source_url: string | null
  source_name: string | null
  effective_date: string | null
  last_verified: string | null
  verified: boolean
  /** Editor note — never shown on the page. */
  verification_note: string | null
}

const ALL = (data as { states: PtStateEntry[] }).states

/**
 * A verified entry must still carry what the page needs: a source and a
 * verification date, plus slabs / frequency when PT applies. Anything less
 * stays unpublished, so a half-filled entry can't go live by accident.
 */
export function isPublishable(e: PtStateEntry): boolean {
  if (!e.verified || !e.source_url || !e.last_verified || e.applicable === null) return false
  if (e.applicable) return e.slabs.length > 0 && !!e.frequency && !!e.annual_max
  return true
}

export function getAllPtStates(): PtStateEntry[] {
  return ALL
}

export function getPublishedPtStates(): PtStateEntry[] {
  return ALL.filter(isPublishable)
}

export function getPublishedPtState(slug: string): PtStateEntry | null {
  return getPublishedPtStates().find((e) => e.slug === slug) ?? null
}

/** Threshold text from the first ("Nil") slab, e.g. "Rs 7,500 a month". */
export function ptThreshold(e: PtStateEntry): string | null {
  const first = e.slabs[0]
  return first && first.tax === 'Nil' ? first.salary.replace(/^Up to /, '') : null
}

/** Page <title> (before the site suffix). */
export function ptTitle(e: PtStateEntry): string {
  return e.applicable
    ? `${e.state} Professional Tax: Slabs & Due Dates`
    : `Is There Professional Tax in ${e.state}?`
}

/** Meta description, under 155 characters. */
export function ptDescription(e: PtStateEntry): string {
  if (!e.applicable) {
    return `${e.state} does not levy Professional Tax on salaries. What that means for employers with staff there or in other states.`
  }
  const above = ptThreshold(e)
  return `Professional Tax in ${e.state}: ${above ? `applies above ${above}, ` : ''}capped at ${e.annual_max} a year. Slabs, filing frequency and due dates.`
}
