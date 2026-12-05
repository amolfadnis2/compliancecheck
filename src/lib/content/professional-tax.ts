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
  // Keyword first ("professional tax <state>" / "<state> professional tax" are the
  // queries these pages get); fall back to a shorter form for long state names.
  if (!e.applicable) return `Is There Professional Tax in ${e.state}?`
  const year = e.last_verified ? ` ${e.last_verified.slice(0, 4)}` : ''
  const full = `Professional Tax in ${e.state}: Slab & Due Dates${year}`
  return full.length <= 60 ? full : `${e.state} Professional Tax: Slabs & Due Dates`
}

/** Meta description, under 155 characters. */
export function ptDescription(e: PtStateEntry): string {
  if (!e.applicable) {
    return `${e.state} does not levy Professional Tax on salaries. What that means for employers with staff there or in other states.`
  }
  const above = ptThreshold(e)
  const full = `${e.state} Professional Tax: ${above ? `nil up to ${above}, ` : ''}max ${e.annual_max} a year. Slab table, due dates, registration, penalty + free state check.`
  return full.length <= 155 ? full : `${e.state} Professional Tax: ${above ? `nil up to ${above}, ` : ''}max ${e.annual_max} a year. Slabs, due dates and registration.`
}

/** FAQ pairs for a published PT state page, built only from the entry's own fields (FAQPage JSON-LD + visible FAQ). */
export function ptFaq(e: PtStateEntry): { question: string; answer: string }[] {
  if (!e.applicable) {
    return [
      {
        question: `Is there Professional Tax in ${e.state}?`,
        answer: `No. ${e.state} does not levy Professional Tax on salaries. Employees working in other states may still be liable there, because PT follows where the employee works.`,
      },
    ]
  }
  const above = ptThreshold(e)
  const faq = [
    {
      question: `What is the Professional Tax slab in ${e.state}?`,
      answer: e.slabs.map((s) => `${s.salary}: ${s.tax}`).join('. ') + '.',
    },
    {
      question: `What is the maximum Professional Tax in ${e.state}?`,
      answer: `${e.annual_max} per person per year.${above ? ` Salaries up to ${above} pay nothing.` : ''}`,
    },
    {
      question: `When is Professional Tax due in ${e.state}?`,
      answer:
        e.due_dates.length > 0
          ? `PT payment is due by the ${e.due_dates.join(' / ')}. Filing frequency: ${e.frequency}.`
          : `Filing frequency is ${e.frequency}. Check the current due dates on the ${e.state} commercial tax / Professional Tax portal.`,
    },
  ]
  if (e.employer_registration) {
    faq.push({ question: `How does an employer register for Professional Tax in ${e.state}?`, answer: e.employer_registration })
  }
  if (e.penalty_summary) {
    faq.push({ question: `What is the penalty for late Professional Tax in ${e.state}?`, answer: e.penalty_summary })
  }
  return faq
}
