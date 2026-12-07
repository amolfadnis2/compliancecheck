import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getPublishedPtState, getPublishedPtStates, ptDescription, ptFaq, ptThreshold, ptTitle } from '@/lib/content/professional-tax'
import { stateSlug } from '@/lib/content/state-compliance'
import { ContentShell } from '@/components/site/ContentShell'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { Breadcrumbs, CalculatorCard } from '@/components/blog/BlogBlocks'
import { JsonLd } from '@/lib/seo/JsonLd'
import { breadcrumbSchema, faqSchema } from '@/lib/seo/schema'
import { absoluteUrl, DEFAULT_OPEN_GRAPH, withSiteSuffix } from '@/lib/seo/site'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

interface Params {
  params: { state: string }
}

// Unverified states are never generated and 404.
export const dynamicParams = false

export function generateStaticParams() {
  return getPublishedPtStates().map((e) => ({ state: e.slug }))
}

export function generateMetadata({ params }: Params): Metadata {
  const e = getPublishedPtState(params.state)
  if (!e) return {}
  const url = absoluteUrl(`/professional-tax/${e.slug}`)
  const title = withSiteSuffix(ptTitle(e))
  const description = ptDescription(e)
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

export default function ProfessionalTaxStatePage({ params }: Params) {
  const e = getPublishedPtState(params.state)
  if (!e) notFound()

  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: 'State-wise compliance', path: '/guides/state-compliance' },
    { name: 'Professional Tax', path: '/professional-tax' },
    { name: e.state, path: `/professional-tax/${e.slug}` },
  ]
  const ctaSlug = `professional-tax-${e.slug}`
  const above = ptThreshold(e)
  const faq = ptFaq(e)

  return (
    <ContentShell>
      <JsonLd data={breadcrumbSchema(crumbs)} />
      <JsonLd data={faqSchema(faq)} />
      <article className="mx-auto max-w-3xl px-4 py-12">
        <Breadcrumbs items={crumbs} />
        <header className="mb-6">
          <h1 className="text-4xl font-bold leading-tight text-gray-900 dark:text-gray-100">
            Professional Tax in {e.state}{e.applicable ? ': Slab, Due Dates & Registration' : ''}
          </h1>
          <p className="mt-3 text-sm text-gray-500 dark:text-gray-400">
            Last verified {formatDate(e.last_verified!)}
            {e.effective_date && <> · Rates effective {formatDate(e.effective_date)}</>}
          </p>
        </header>

        {e.applicable ? (
          <>
            <p className={para}>
              {e.state} levies Professional Tax (PT). Employers deduct it from salaries and deposit
              it with the state{above ? <>; it applies to salaries above {above}</> : null}, and
              the total per person is capped at {e.annual_max} a year.
            </p>

            <dl className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                { label: 'Applies above', value: above ?? 'See slabs' },
                { label: 'Maximum per year', value: e.annual_max },
                { label: 'Filing frequency', value: e.frequency },
              ].map((item) => (
                <div key={item.label} className="rounded-lg border border-neutral-200 p-4 dark:border-gray-800">
                  <dt className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">{item.label}</dt>
                  <dd className="mt-1 text-lg font-semibold text-gray-900 dark:text-gray-100">{item.value}</dd>
                </div>
              ))}
            </dl>

            <AssessmentCTA assessment={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} variant="top" postSlug={ctaSlug} />

            <h2 className={sectionTitle}>{e.state} Professional Tax slabs</h2>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr>
                    <th className="border border-neutral-200 bg-neutral-100 px-3 py-2 font-semibold dark:border-gray-700 dark:bg-gray-800">Monthly salary</th>
                    <th className="border border-neutral-200 bg-neutral-100 px-3 py-2 font-semibold dark:border-gray-700 dark:bg-gray-800">Professional Tax</th>
                  </tr>
                </thead>
                <tbody>
                  {e.slabs.map((slab) => (
                    <tr key={slab.salary}>
                      <td className="border border-neutral-200 px-3 py-2 dark:border-gray-700">{slab.salary}</td>
                      <td className="border border-neutral-200 px-3 py-2 dark:border-gray-700">{slab.tax}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-3 text-sm text-gray-600 dark:text-gray-400">
              To see the exact monthly deduction for a salary, use the{' '}
              <Link href="/calculator/pf-esi-pt" className="font-medium text-primary underline underline-offset-2">
                PF, ESI &amp; Professional Tax Calculator
              </Link>
              .
            </p>

            <h2 className={sectionTitle}>Due dates</h2>
            {e.due_dates.length > 0 ? (
              <ul className={`ml-6 list-disc space-y-1 ${para}`}>
                {e.due_dates.map((d) => (
                  <li key={d}>PT payment due: {d}</li>
                ))}
              </ul>
            ) : (
              <p className={para}>
                Check the current payment and return due dates for {e.state} on the state&apos;s
                commercial tax / Professional Tax portal.
              </p>
            )}

            {e.employer_registration && (
              <>
                <h2 className={sectionTitle}>Employer registration</h2>
                <p className={para}>{e.employer_registration}</p>
              </>
            )}

            {e.penalty_summary && (
              <>
                <h2 className={sectionTitle}>Penalties</h2>
                <p className={para}>{e.penalty_summary}</p>
              </>
            )}
          </>
        ) : (
          <>
            <p className={para}>
              {e.state} does not levy Professional Tax on salaries. If all your employees work in{' '}
              {e.state}, you have no PT to deduct or deposit for them. Employees in other states may
              still be liable, because PT follows where the employee works.
            </p>
            <AssessmentCTA assessment={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} variant="top" postSlug={ctaSlug} />
          </>
        )}

        <h2 className={sectionTitle}>Frequently asked questions</h2>
        <dl className="space-y-5">
          {faq.map((item) => (
            <div key={item.question}>
              <dt className="font-semibold text-gray-900 dark:text-gray-100">{item.question}</dt>
              <dd className={`mt-1 ${para}`}>{item.answer}</dd>
            </div>
          ))}
        </dl>

        <h2 className={sectionTitle}>Source</h2>
        <p className={para}>
          {e.source_name ?? 'Source'}:{' '}
          <a href={e.source_url!} className="font-medium text-primary underline underline-offset-2" rel="noopener">
            {e.source_url!.replace(/^https?:\/\//, '')}
          </a>
        </p>

        <blockquote className="my-6 border-l-4 border-primary/40 bg-neutral-50 py-2 pl-4 text-sm italic text-gray-700 dark:bg-gray-800 dark:text-gray-300">
          This page is general information, not legal advice. Professional Tax slabs and due dates
          are revised by individual states: verify on the {e.state} commercial tax / Professional
          Tax portal before finalising payroll.
        </blockquote>

        <AssessmentCTA assessment={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE} variant="end" postSlug={ctaSlug} />

        <div className="max-w-md">
          <CalculatorCard calculator="pf-esi-pt" />
        </div>

        <h2 className={sectionTitle}>Related</h2>
        <ul className={`ml-6 list-disc space-y-1 ${para}`}>
          <li>
            <Link href="/blog/professional-tax-state-wise-guide" className="text-primary underline underline-offset-2">
              Professional Tax in India: state-wise guide
            </Link>
          </li>
          <li>
            <Link href="/professional-tax" className="text-primary underline underline-offset-2">
              Professional Tax in other states
            </Link>
          </li>
          <li>
            <Link href={`/guides/${stateSlug(e.state)}`} className="text-primary underline underline-offset-2">
              {e.state} compliance guide (PT, LWF, Shops &amp; Establishment)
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
