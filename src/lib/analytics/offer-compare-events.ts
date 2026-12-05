/**
 * PostHog events for the CTC / offer-comparison calculator (/calculator/ctc).
 *
 * PRIVACY RULE: no salary figures, company names, rent, emails or free text
 * ever reach PostHog. Unlike pf-events.ts (which drops known-bad keys), this
 * wrapper is a WHITELIST: only the keys in ALLOWED survive, and each must
 * pass its own check. Anything else is dropped silently.
 *
 * Every event name starts with `offer_` so reports don't mix with other tools.
 */

import { trackEvent } from './tracking'

export const OFFER_EVENTS = {
  CALCULATOR_STARTED: 'offer_calculator_started',
  OFFER_ADDED: 'offer_offer_added',
  CTC_ONLY_MODE_USED: 'offer_ctc_only_mode_used',
  RESULTS_VIEWED: 'offer_results_viewed',
  REGIME_TOGGLED: 'offer_regime_toggled',
  SUGGESTION_EXPANDED: 'offer_suggestion_expanded',
  PDF_EXPORTED: 'offer_pdf_exported',
  SAVE_CLICKED: 'offer_save_clicked',
  COMPARISON_SAVED: 'offer_comparison_saved',
  SHARE_LINK_CREATED: 'offer_share_link_created',
  SHARE_LINK_VIEWED: 'offer_share_link_viewed',
  BLOG_CTA_CLICKED: 'offer_blog_cta_clicked',
  FEEDBACK_SUBMITTED: 'offer_feedback_submitted',
  CALC_ERROR: 'offer_calc_error',
} as const

export type OfferEventName = (typeof OFFER_EVENTS)[keyof typeof OFFER_EVENTS]

/** CTC bands, never the CTC itself. */
const CTC_BANDS = ['0-5L', '5-10L', '10-20L', '20-35L', '35-50L', '50L-1Cr', '1Cr+'] as const
export type CtcBand = (typeof CTC_BANDS)[number]

export function ctcBand(ctc: number): CtcBand {
  if (ctc < 500000) return '0-5L'
  if (ctc < 1000000) return '5-10L'
  if (ctc < 2000000) return '10-20L'
  if (ctc < 3500000) return '20-35L'
  if (ctc < 5000000) return '35-50L'
  if (ctc < 10000000) return '50L-1Cr'
  return '1Cr+'
}

const isOneOf = (list: readonly string[]) => (v: unknown) => typeof v === 'string' && list.includes(v)
/** A short code-like string: lower-case letters, digits, _ and -. No spaces, so no free text. */
const isCode = (v: unknown) => typeof v === 'string' && /^[a-z0-9_-]{1,40}$/.test(v)

/** The only properties allowed out, each with its own check. */
const ALLOWED: Record<string, (v: unknown) => boolean> = {
  ctc_band: isOneOf(CTC_BANDS),
  city: isCode, // city code like 'pune' or 'other'
  offer_count: (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 4,
  regime_winner: isOneOf(['old', 'new']),
  regime: isOneOf(['old', 'new']),
  mode: isOneOf(['detailed', 'ctc_only', 'single', 'compare']),
  view: isOneOf(['year1', 'steady']),
  suggestion_id: isCode,
  channel: isOneOf(['copy', 'whatsapp', 'linkedin', 'email']),
  error_code: isCode,
  field: isCode,
  post_slug: isCode,
  rule_set_version: (v) => typeof v === 'string' && /^[a-z0-9.-]{1,30}$/.test(v),
  rating: (v) => Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 5,
}

/** Keep only whitelisted keys whose values pass their check. */
export function sanitizeOfferProps(props: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(props)) {
    const check = ALLOWED[k]
    if (check && check(v)) out[k] = v
  }
  return out
}

/** The single entry point for this calculator's analytics. */
export function track(event: OfferEventName, props: Record<string, unknown> = {}) {
  trackEvent(event, sanitizeOfferProps(props))
}
