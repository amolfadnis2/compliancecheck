import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  formatRupees,
  getPublishedMinimumWageState,
  getPublishedMinimumWageStates,
  minimumWageDescription,
  minimumWageTitle,
} from '@/lib/content/minimum-wage'
import { stateSlug } from '@/lib/content/state-compliance'
import { ContentShell } from '@/components/site/ContentShell'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { Breadcrumbs } from '@/components/blog/BlogBlocks'
import { JsonLd } from '@/lib/seo/JsonLd'
import { breadcrumbSchema } from '@/lib/seo/schema'
import { absoluteUrl, DEFAULT_OPEN_GRAPH, withSiteSuffix } from '@/lib/seo/site'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

interface Params {
  params: { state: string }
}

// Only verified states are generated; everything else 404s. With no verified
// data yet, no state pages exist.
export const dynamicParams = false

export function generateStaticParams() {
  return getPublishedMinimumWageStates().map((e) => ({ state: e.slug }))
}

export function generateMetadata({ params }: Params): Metadata {
  const e = getPublishedMinimumWageState(params.state)
  if (!e) return {}
  const url = absoluteUrl(`/minimum-wage/${e.slug}`)
  const title = withSiteSuffix(minimumWageTitle(e))
  const description = minimumWageDescription(e)
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { ...DEFAULT_OPEN_GRAPH, title, description, url, type: 'article' },
    twitter: { card: 'summary_large_image', title, description },
  }
}

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' })
}

const sectionTitle = 'mt-10 mb-3 text-2xl font-bold text-gray-900 dark:text-gray-100'
const para = 'leading-7 text-gray-700 dark:text-gray-300'
const cell = 'border border-neutral-200 px-3 py-2 dark:border-gray-700'
const head = `${cell} bg-neutral-100 font-semibold dark:bg-gray-800`

export default function MinimumWageStatePage({ params }: Params) {
  const e = getPublishedMinimumWageState(params.state)
  if (!e) notFound()

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: 'State-wise compliance', path: '/guides/state-compliance' },
    { name: 'Minimum wages', path: '/minimum-wage' },
    { name: e.state, path: `/minimum-wage/${e.slug}` },
  ]
  const hasZones = e.rates.some((r) => r.zone)
  const ctaSlug = `minimum-wage-${e.slug}`

  return (
    <ContentShell>
      <JsonLd data={breadcrumbSchema(crumbs)} />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <Breadcrumbs items={crumbs} />
        <header className="mb-6">
          <h1 className="text-4xl font-bold leading-tight text-gray-900 dark:text-gray-100">
            Minimum wages in {e.state}
          </h1>
          <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
            Rates effective {formatDate(e.effective_date!)} · Last verified {formatDate(e.last_verified!)}
            {e.next_revision_expected && <> · Next revision expected {formatDate(e.next_revision_expected)}</>}
          </p>
        </header>

        <AssessmentCTA assessment={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} variant="top" postSlug={ctaSlug} />

        <h2 className={sectionTitle}>Current rates</h2>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr>
                <th className={head}>Category</th>
                {hasZones && <th className={head}>Zone / area</th>}
                <th className={head}>Per day</th>
                <th className={head}>Per month</th>
              </tr>
            </thead>
            <tbody>
              {e.rates.map((r) => (
                <tr key={`${r.category}-${r.zone ?? ''}`}>
                  <td className={cell}>{r.category}</td>
                  {hasZones && <td className={cell}>{r.zone ?? '-'}</td>}
                  <td className={cell}>{typeof r.daily === 'number' ? formatRupees(r.daily) : '-'}</td>
                  <td className={cell}>{typeof r.monthly === 'number' ? formatRupees(r.monthly) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {e.includes_vda !== null && (
          <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
            {e.includes_vda
              ? 'Rates include the variable dearness allowance (VDA).'
              : 'Rates are basic wages; the variable dearness allowance (VDA) is paid on top.'}
          </p>
        )}

        <h2 className={sectionTitle}>Source</h2>
        <p className={para}>
          {e.notification_title ?? 'State minimum wage notification'}:{' '}
          <a href={e.source_url!} className="font-medium text-primary underline underline-offset-2" rel="noopener">
            {e.source_url!.replace(/^https?:\/\//, '')}
          </a>
        </p>

        <blockquote className="my-6 border-l-4 border-primary/40 bg-neutral-50 py-2 pl-4 text-sm italic text-gray-700 dark:bg-gray-800 dark:text-gray-300">
          This page is general information, not legal advice. Minimum wages are revised during the
          year and can differ by scheduled employment and zone: check the latest {e.state} Labour
          Department notification before setting pay.
        </blockquote>

        <AssessmentCTA assessment={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} variant="end" postSlug={ctaSlug} />

        <h2 className={sectionTitle}>Related</h2>
        <ul className={`ml-6 list-disc space-y-1 ${para}`}>
          <li>
            <Link href="/blog/minimum-wages-under-the-code-on-wages-a-state-wise-overview" className="text-primary underline underline-offset-2">
              Minimum wages under the Code on Wages: a state-wise overview
            </Link>
          </li>
          <li>
            <Link href={`/guides/${stateSlug(e.state)}`} className="text-primary underline underline-offset-2">
              {e.state} compliance guide
            </Link>
          </li>
          <li>
            <Link href="/guides/state-compliance" className="text-primary underline underline-offset-2">
              All state-wise compliance guides
            </Link>
          </li>
        </ul>
      </article>
    </ContentShell>
  )
}
