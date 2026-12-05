import { RULES_2026_27 } from '@/lib/calculators/offer-compare'

function fmt(d: string) {
  return new Date(`${d}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** Persistent disclaimer shown with every result. */
export function RulesBanner() {
  return (
    <p role="note" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
      Estimates for Tax Year {RULES_2026_27.taxYear} using rules as of {fmt(RULES_2026_27.lastReviewed)}. Not tax or legal advice. Verify with your
      employer/CA.
    </p>
  )
}
