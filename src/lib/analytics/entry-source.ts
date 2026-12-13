/**
 * Entry attribution for the assessment funnel.
 *
 * Answers "where did this visitor come from?" for `assessment_landing_view`
 * and `assessment_started`:
 *
 * - `entry_source`: blog | calculator | home | direct | other. An explicit
 *   `?src=` query param wins (blog CTAs send `?src=blog&post=<slug>`);
 *   otherwise it is derived from the previous page on this site, or from
 *   `document.referrer` on the first page of a visit.
 * - `referrer_path`: the previous path on this site, if there was one.
 *   Next.js client-side navigation does not update `document.referrer`, so
 *   the provider records each route change in sessionStorage
 *   (`recordNavigation`).
 * - `post_slug`: the blog post / guide that sent the visitor (`?post=`).
 *
 * The landing page stores its attribution so the app page can reuse it when
 * the assessment actually starts (the landing page's "Start" buttons don't
 * carry the query string).
 *
 * Every storage access is wrapped: sessionStorage can be unavailable (private
 * mode, blocked storage) and attribution must never break an assessment.
 */

import { ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'

export type EntrySource = 'blog' | 'calculator' | 'home' | 'direct' | 'other'

const ENTRY_SOURCES: readonly EntrySource[] = ['blog', 'calculator', 'home', 'direct', 'other']

/**
 * `/assessment/<route>` slug per type. Kept here (not imported from
 * assessment-meta) so the client analytics bundle doesn't pull in the SEO FAQ
 * copy; tests/unit/blog-cta-map.test.ts checks it matches ASSESSMENT_META.
 */
export const ASSESSMENT_SLUGS: Record<AssessmentType, string> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: 'statutory-health',
  [ASSESSMENT_TYPES.LABOUR_CODE]: 'labour-code',
  [ASSESSMENT_TYPES.DPDP]: 'dpdp',
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: 'state-wise-compliance',
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: 'food-business',
  [ASSESSMENT_TYPES.POSH]: 'posh',
  [ASSESSMENT_TYPES.AUTO_DEALER]: 'auto-dealer',
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: 'gst-compliance',
}

export function assessmentSlug(type: AssessmentType): string {
  return ASSESSMENT_SLUGS[type] ?? type
}

/** Which bucket a path on this site belongs to. */
export function classifyPath(path: string): EntrySource {
  if (path === '/' || path === '') return 'home'
  if (/^\/(blog|guides|professional-tax|minimum-wage)(\/|$)/.test(path)) return 'blog'
  if (/^\/calculators?(\/|$)/.test(path)) return 'calculator'
  return 'other'
}

/** Pure derivation, unit-tested. */
export function deriveEntrySource(input: {
  src?: string | null
  previousPath?: string
  externalReferrer?: string
}): EntrySource {
  const src = input.src?.toLowerCase()
  if (src && (ENTRY_SOURCES as readonly string[]).includes(src)) return src as EntrySource
  if (input.previousPath) return classifyPath(input.previousPath)
  return input.externalReferrer ? 'other' : 'direct'
}

// ---------------------------------------------------------------------------
// Session storage
// ---------------------------------------------------------------------------

const NAV_KEY = 'cc_nav'
const ATTRIBUTION_KEY = 'cc_entry_attribution'

function readJson<T>(key: string): T | null {
  try {
    const raw = window.sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage unavailable: attribution falls back to referrer only.
  }
}

interface NavState {
  prev?: string
  cur?: string
}

/** Called by the PostHog provider on every route change. */
export function recordNavigation(pathname: string) {
  if (typeof window === 'undefined') return
  const nav = readJson<NavState>(NAV_KEY) ?? {}
  if (nav.cur === pathname) return
  writeJson(NAV_KEY, { prev: nav.cur, cur: pathname })
}

/**
 * The page on this site the visitor was on before the current one. Works
 * whether or not the provider has already recorded the current route.
 */
export function getPreviousPath(): string | undefined {
  if (typeof window === 'undefined') return undefined
  const here = window.location.pathname
  const nav = readJson<NavState>(NAV_KEY)
  if (nav?.cur && nav.cur !== here) return nav.cur
  if (nav?.cur === here && nav.prev) return nav.prev
  // First page of the visit: a same-origin document.referrer still counts.
  try {
    if (document.referrer) {
      const ref = new URL(document.referrer)
      if (ref.origin === window.location.origin && ref.pathname !== here) return ref.pathname
    }
  } catch {
    // Malformed referrer: ignore.
  }
  return undefined
}

function externalReferrer(): string | undefined {
  try {
    if (!document.referrer) return undefined
    const ref = new URL(document.referrer)
    return ref.origin === window.location.origin ? undefined : ref.hostname
  } catch {
    return undefined
  }
}

export interface EntryAttribution {
  assessment_slug: string
  entry_source: EntrySource
  referrer_path?: string
  post_slug?: string
}

function currentAttribution(slug: string): EntryAttribution {
  const params = new URLSearchParams(window.location.search)
  const previousPath = getPreviousPath()
  const post = params.get('post')
  return {
    assessment_slug: slug,
    entry_source: deriveEntrySource({
      src: params.get('src'),
      previousPath,
      externalReferrer: externalReferrer(),
    }),
    ...(previousPath ? { referrer_path: previousPath } : {}),
    ...(post ? { post_slug: post.slice(0, 200) } : {}),
  }
}

/** Landing page: compute attribution and remember it for the app page. */
export function captureLandingAttribution(type: AssessmentType): EntryAttribution {
  const slug = assessmentSlug(type)
  if (typeof window === 'undefined') return { assessment_slug: slug, entry_source: 'direct' }
  const attribution = currentAttribution(slug)
  writeJson(ATTRIBUTION_KEY, attribution)
  return attribution
}

/**
 * Assessment start: an explicit `?src=` on the app page wins; otherwise the
 * attribution the landing page stored for this assessment; otherwise derive
 * it from the previous page (e.g. a homepage card straight to the app page).
 */
export function getStartAttribution(type: AssessmentType): EntryAttribution {
  const slug = assessmentSlug(type)
  if (typeof window === 'undefined') return { assessment_slug: slug, entry_source: 'direct' }
  const here = currentAttribution(slug)
  if (new URLSearchParams(window.location.search).get('src')) return here
  const stored = readJson<EntryAttribution>(ATTRIBUTION_KEY)
  const cameFromLanding = here.referrer_path?.startsWith('/assessments/landing/') ?? false
  if (stored?.assessment_slug === slug && cameFromLanding) return stored
  return here
}

// ---------------------------------------------------------------------------
// First-touch acquisition (stored on the assessment row at submit, so revenue
// can be joined to channel / campaign in the database, not only in PostHog).
// ---------------------------------------------------------------------------

const FIRST_TOUCH_KEY = 'cc_first_touch'
const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'] as const

/** What the server accepts in `body.acquisition` (see lib/persistence/acquisition.ts). No PII. */
export interface Acquisition {
  utm_source?: string
  utm_medium?: string
  utm_campaign?: string
  utm_term?: string
  utm_content?: string
  gclid?: boolean
  referrer_host?: string
  landing_path?: string
  partner_link?: boolean
  entry_source?: EntrySource
}

/** First page of the visit wins; later pages never overwrite it. */
function recordFirstTouch(pathname: string) {
  if (readJson<Acquisition>(FIRST_TOUCH_KEY)) return
  const params = new URLSearchParams(window.location.search)
  const touch: Acquisition = { landing_path: pathname.slice(0, 200) }
  for (const k of UTM_KEYS) {
    const v = params.get(k)
    if (v) touch[k] = v.slice(0, 100)
  }
  if (params.get('gclid')) touch.gclid = true
  if (params.get('partner') === '1') touch.partner_link = true
  const host = externalReferrer()
  if (host) touch.referrer_host = host
  writeJson(FIRST_TOUCH_KEY, touch)
}

/** Route-change hook used by the PostHog provider: navigation + first touch. */
export function recordVisit(pathname: string) {
  if (typeof window === 'undefined') return
  recordFirstTouch(pathname)
  recordNavigation(pathname)
}

/** Sent as `acquisition` with every assessment / calculator submit. */
export function getAcquisition(): Acquisition {
  if (typeof window === 'undefined') return {}
  const touch = readJson<Acquisition>(FIRST_TOUCH_KEY) ?? {}
  const entry = readJson<EntryAttribution>(ATTRIBUTION_KEY)
  return { ...touch, ...(entry?.entry_source ? { entry_source: entry.entry_source } : {}) }
}
