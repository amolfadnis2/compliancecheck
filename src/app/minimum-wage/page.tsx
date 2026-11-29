import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPublishedMinimumWageStates } from '@/lib/content/minimum-wage'
import { ContentShell } from '@/components/site/ContentShell'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { Breadcrumbs } from '@/components/blog/BlogBlocks'
import { JsonLd } from '@/lib/seo/JsonLd'
import { breadcrumbSchema } from '@/lib/seo/schema'
import { absoluteUrl, DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const url = absoluteUrl('/minimum-wage')
const title = 'Minimum Wages by State | ComplianceCheck'
const description =
  'Current state minimum wage rates by skill category, with the effective date, next expected revision and the official notification for each state.'

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: url },
  openGraph: { ...DEFAULT_OPEN_GRAPH, title, description, url, type: 'website' },
}

const crumbs = [
  { name: 'Home', path: '/' },
  { name: 'Guides', path: '/blog' },
  { name: 'State-wise compliance', path: '/guides/state-compliance' },
  { name: 'Minimum wages', path: '/minimum-wage' },
]

export default function MinimumWageIndexPage() {
  const states = getPublishedMinimumWageStates()
  // Not published until at least one state has verified data.
  if (states.length === 0) notFound()

  return (
    <ContentShell>
      <JsonLd data={breadcrumbSchema(crumbs)} />
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Breadcrumbs items={crumbs} />
        <header className="mb-6">
          <h1 className="text-4xl font-bold leading-tight text-gray-900 dark:text-gray-100">
            Minimum wages by state
          </h1>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
            Each state notifies its own minimum wages and revises them during the year. Pick a state
            for its current rates, effective date and source notification.
          </p>
        </header>
        <ul className="grid gap-3 sm:grid-cols-2">
          {states.map((e) => (
            <li key={e.slug}>
              <Link
                href={`/minimum-wage/${e.slug}`}
                className="block rounded-lg border border-neutral-200 p-4 font-medium text-gray-900 hover:border-primary hover:text-primary dark:border-gray-800 dark:text-gray-100"
              >
                {e.state} minimum wages
              </Link>
            </li>
          ))}
        </ul>
        <AssessmentCTA assessment={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} variant="end" postSlug="minimum-wage" />
      </div>
    </ContentShell>
  )
}
