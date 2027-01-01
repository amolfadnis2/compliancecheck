/**
 * AssessmentCTA — conversion block linking content (blog posts, topic hubs,
 * state pages) to the relevant assessment. Name, route and price come from
 * the assessment-meta single source of truth so copy stays in sync with the
 * product.
 *
 * Variants:
 *   - top:    slim one-line banner under the post intro
 *   - inline: card placed mid-article
 *   - end:    full card (what you get free, price, sample report)
 *
 * With a `postSlug`, the link goes to the landing page with
 * `?src=blog&post=<postSlug>` (picked up by entry attribution, see
 * @/lib/analytics/entry-source) and each click sends `blog_cta_clicked`.
 *
 * With a `hook` (post-specific copy from BLOG_CTA_MAP), the top and inline
 * variants ask the post's own question instead of the generic line; clicks
 * then carry `copy: 'post_specific'` so the two can be compared.
 */

import { type AssessmentType, ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { getAssessmentMeta, describeAssessment } from '@/lib/seo/assessment-meta'
import { formatPrice } from '@/lib/constants/india'
import { LAW_LINE } from '@/lib/content/why-us'
import { getSampleReportPath } from '@/lib/pdf/sample-report-paths'
import type { BlogCtaHook } from '@/lib/blog/cta-map'
import { CtaLink } from './CtaLink'

export type AssessmentCTAVariant = 'top' | 'inline' | 'end'

/** "Check if your business complies with ___." */
const COMPLIES_WITH: Record<AssessmentType, string> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: 'PF, ESI, Professional Tax, gratuity and bonus rules',
  [ASSESSMENT_TYPES.LABOUR_CODE]: 'the new Labour Codes',
  [ASSESSMENT_TYPES.DPDP]: 'the DPDP Act',
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: "your state's Professional Tax, LWF and Shops Act rules",
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: 'FSSAI and restaurant licensing rules',
  [ASSESSMENT_TYPES.POSH]: 'the POSH Act',
  [ASSESSMENT_TYPES.AUTO_DEALER]: 'dealership compliance rules',
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: 'GST registration, invoicing, ITC and return-filing rules',
}

export function assessmentCtaHref(landingPath: string, postSlug?: string): string {
  if (!postSlug) return landingPath
  return `${landingPath}?${new URLSearchParams({ src: 'blog', post: postSlug }).toString()}`
}

interface AssessmentCTAProps {
  assessment: AssessmentType
  variant?: AssessmentCTAVariant
  /** Blog post slug (or content id such as "guides-posh"). Enables attribution + click tracking. */
  postSlug?: string
  /** Post-specific copy for the top and inline variants (ignored by `end`). */
  hook?: BlogCtaHook
}

export function AssessmentCTA({ assessment, variant = 'end', postSlug, hook }: AssessmentCTAProps) {
  const meta = getAssessmentMeta(assessment)
  const d = describeAssessment(meta)
  const href = assessmentCtaHref(d.landingPath, postSlug)
  const useHook = Boolean(hook) && variant !== 'end'
  const track = postSlug
    ? {
        post_slug: postSlug,
        assessment_slug: meta.assessmentRoute,
        assessment_type: assessment,
        variant,
        copy: useHook ? ('post_specific' as const) : ('generic' as const),
      }
    : undefined
  const priceLabel = d.isFree
    ? 'Free'
    : `Free summary - full report ${formatPrice(d.pricePaise / 100)}`

  if (variant === 'top') {
    return (
      <CtaLink
        href={href}
        track={track}
        className="my-6 flex flex-col gap-1 rounded-lg border border-primary/30 bg-primary/5 px-4 py-3 text-sm text-gray-800 hover:border-primary sm:flex-row sm:items-center sm:justify-between sm:gap-4 dark:text-gray-200"
      >
        <span>
          <strong className="font-semibold text-gray-900 dark:text-gray-100">
            {useHook && hook ? hook.question : `Check if your business complies with ${COMPLIES_WITH[assessment]}.`}
          </strong>
        </span>
        <span className="shrink-0 font-semibold text-primary dark:text-blue-400">
          {useHook && hook ? hook.action : 'Free summary in minutes'} →
        </span>
      </CtaLink>
    )
  }

  if (variant === 'inline') {
    return (
      <aside className="my-8 rounded-xl border border-neutral-200 bg-neutral-50 p-5 dark:border-gray-700 dark:bg-gray-800/60">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">Quick check</p>
        <p className="mt-1 text-lg font-bold text-gray-900 dark:text-gray-100">
          {useHook && hook ? hook.question : `Does your business comply with ${COMPLIES_WITH[assessment]}?`}
        </p>
        <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
          Answer a few questions and see your compliance score and top gaps for free.
        </p>
        <CtaLink
          href={href}
          track={track}
          className="mt-4 inline-flex min-h-[44px] items-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
        >
          {useHook && hook ? hook.action : 'Start free assessment'} →
        </CtaLink>
      </aside>
    )
  }

  const samplePath = getSampleReportPath(assessment)
  return (
    <div className="my-10 rounded-xl border border-primary/30 bg-primary/5 p-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-primary">
        Check your status
      </p>
      <h3 className="mt-1 text-xl font-bold text-gray-900 dark:text-gray-100">{d.name}</h3>
      <p className="mt-2 text-gray-700 dark:text-gray-300">{d.blurb}</p>
      <ul className="mt-3 space-y-1 text-sm text-gray-700 dark:text-gray-300">
        <li>
          <span className="font-semibold text-gray-900 dark:text-gray-100">Free:</span> your
          compliance score and your top gaps
        </li>
        {!d.isFree && (
          <li>
            <span className="font-semibold text-gray-900 dark:text-gray-100">Full report:</span>{' '}
            {formatPrice(d.pricePaise / 100)}, one-time - action plan, legal references, PDF
          </li>
        )}
      </ul>
      <p className="mt-3 text-sm text-gray-700 dark:text-gray-300">{LAW_LINE}</p>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <CtaLink
          href={href}
          track={track}
          className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 py-2.5 font-medium text-white hover:bg-primary-dark"
        >
          Start free assessment →
        </CtaLink>
        <span className="text-sm text-gray-500 dark:text-gray-400">{priceLabel} · no subscription</span>
      </div>
      {samplePath && (
        <p className="mt-3 text-sm">
          <a
            href={samplePath}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary underline hover:no-underline"
          >
            See a full sample report (PDF)
          </a>
          <span className="text-gray-500 dark:text-gray-400"> — real format, fictional company</span>
        </p>
      )}
    </div>
  )
}
