/**
 * Topic hub page (/guides/<cluster>): intro, the cluster's assessment CTA,
 * its free calculators and every post in the cluster. One thin route file per
 * hub renders this (static routes take precedence over /guides/[state]).
 */

import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getClusterHub, getClusterPosts, hubPath } from '@/lib/blog/clusters'
import type { BlogCluster } from '@/lib/blog/cta-map'
import { ContentShell } from '@/components/site/ContentShell'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { Breadcrumbs, CalculatorCard, PostCardGrid } from '@/components/blog/BlogBlocks'
import { JsonLd } from '@/lib/seo/JsonLd'
import { breadcrumbSchema } from '@/lib/seo/schema'
import { absoluteUrl, DEFAULT_OPEN_GRAPH, withSiteSuffix } from '@/lib/seo/site'

export function clusterHubMetadata(key: BlogCluster): Metadata {
  const hub = getClusterHub(key)
  if (!hub) return {}
  const url = absoluteUrl(hubPath(key))
  const title = withSiteSuffix(hub.title)
  return {
    title,
    description: hub.description,
    alternates: { canonical: url },
    openGraph: { ...DEFAULT_OPEN_GRAPH, title, description: hub.description, url, type: 'website' },
    twitter: { card: 'summary_large_image', title, description: hub.description },
  }
}

export function ClusterHubPage({ hubKey }: { hubKey: BlogCluster }) {
  const hub = getClusterHub(hubKey)
  if (!hub) notFound()
  const posts = getClusterPosts(hubKey)
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: hub.name, path: hubPath(hubKey) },
  ]

  return (
    <ContentShell>
      <JsonLd data={breadcrumbSchema(crumbs)} />
      <div className="mx-auto max-w-3xl px-4 py-12">
        <Breadcrumbs items={crumbs} />
        <header className="mb-6">
          <h1 className="text-4xl font-bold leading-tight text-gray-900 dark:text-gray-100">
            {hub.name} guides
          </h1>
          {hub.intro.map((para) => (
            <p key={para} className="mt-4 text-lg text-gray-600 dark:text-gray-400">
              {para}
            </p>
          ))}
        </header>

        <AssessmentCTA assessment={hub.assessment} variant="top" postSlug={`guides-${hubKey}`} />

        {(hub.calculators.length > 0 || hub.links) && (
          <section className="mt-8" aria-labelledby="hub-tools">
            <h2 id="hub-tools" className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
              Free tools
            </h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {hub.calculators.map((c) => (
                <CalculatorCard key={c} calculator={c} />
              ))}
            </div>
            {hub.links && (
              <ul className="mt-4 space-y-2 text-sm">
                {hub.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="font-medium text-primary hover:underline">
                      {l.label} →
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="mt-10" aria-labelledby="hub-posts">
          <h2 id="hub-posts" className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
            All {hub.name} guides ({posts.length})
          </h2>
          <PostCardGrid posts={posts} />
        </section>

        <AssessmentCTA assessment={hub.assessment} variant="end" postSlug={`guides-${hubKey}`} />
      </div>
    </ContentShell>
  )
}
