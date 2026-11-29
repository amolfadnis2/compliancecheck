import type { Metadata } from 'next'
import Link from 'next/link'
import { getPublishedPtStates, ptThreshold } from '@/lib/content/professional-tax'
import { ContentShell } from '@/components/site/ContentShell'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { Breadcrumbs, CalculatorCard } from '@/components/blog/BlogBlocks'
import { JsonLd } from '@/lib/seo/JsonLd'
import { breadcrumbSchema } from '@/lib/seo/schema'
import { absoluteUrl, DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

const url = absoluteUrl('/professional-tax')
const title = 'Professional Tax by State | ComplianceCheck'
const description =
  'State-by-state Professional Tax pages: which states levy PT, the salary threshold, annual cap, filing frequency and due dates, with sources.'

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
  { name: 'Professional Tax', path: '/professional-tax' },
]

const linkCard =
  'block h-full rounded-lg border border-neutral-200 p-4 hover:border-primary dark:border-gray-800'

export default function ProfessionalTaxIndexPage() {
  const states = getPublishedPtStates()
  const levying = states.filter((e) => e.applicable)
  const exempt = states.filter((e) => !e.applicable)

  return (
    <ContentShell>
      <JsonLd data={breadcrumbSchema(crumbs)} />
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Breadcrumbs items={crumbs} />
        <header className="mb-6">
          <h1 className="text-4xl font-bold leading-tight text-gray-900 dark:text-gray-100">
            Professional Tax by state
          </h1>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">
            Professional Tax is set by each state, so whether you deduct it depends on where your
            employees work. Pick a state for its threshold, cap, filing frequency and sources. For the
            full picture, read the{' '}
            <Link href="/blog/professional-tax-state-wise-guide" className="text-primary underline underline-offset-2">
              state-wise Professional Tax guide
            </Link>
            .
          </p>
        </header>

        <AssessmentCTA assessment={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} variant="top" postSlug="professional-tax" />

        {levying.length > 0 && (
          <section className="mt-8" aria-labelledby="levying">
            <h2 id="levying" className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
              States that levy Professional Tax
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {levying.map((e) => {
                const above = ptThreshold(e)
                return (
                  <li key={e.slug}>
                    <Link href={`/professional-tax/${e.slug}`} className={linkCard}>
                      <span className="font-semibold text-gray-900 dark:text-gray-100">{e.state}</span>
                      <span className="mt-1 block text-sm text-gray-600 dark:text-gray-400">
                        {above ? `Above ${above} · ` : ''}max {e.annual_max}/year · {e.frequency}
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {exempt.length > 0 && (
          <section className="mt-10" aria-labelledby="exempt">
            <h2 id="exempt" className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
              States and UTs with no Professional Tax on salaries
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {exempt.map((e) => (
                <li key={e.slug}>
                  <Link href={`/professional-tax/${e.slug}`} className={linkCard}>
                    <span className="font-semibold text-gray-900 dark:text-gray-100">{e.state}</span>
                    <span className="mt-1 block text-sm text-gray-600 dark:text-gray-400">No PT on salaries</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="mt-8 text-sm text-gray-600 dark:text-gray-400">
          States not listed here are still being verified. Until then, see the{' '}
          <Link href="/guides" className="text-primary underline underline-offset-2">
            compliance guide for every state
          </Link>{' '}
          or check the state&apos;s Professional Tax portal.
        </p>

        <AssessmentCTA assessment={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} variant="end" postSlug="professional-tax" />
        <div className="max-w-md">
          <CalculatorCard calculator="pf-esi-pt" />
        </div>
      </div>
    </ContentShell>
  )
}
