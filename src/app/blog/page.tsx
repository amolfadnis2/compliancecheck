import type { Metadata } from 'next'
import Link from 'next/link'
import { getAllPosts, type PostMeta } from '@/lib/blog/posts'
import { CLUSTER_HUBS, FEATURED_POST_SLUGS, getClusterPosts, hubPath } from '@/lib/blog/clusters'
import { PostCardGrid } from '@/components/blog/BlogBlocks'
import { ASSESSMENT_META } from '@/lib/seo/assessment-meta'
import { ContentShell } from '@/components/site/ContentShell'
import { JsonLd } from '@/lib/seo/JsonLd'
import { breadcrumbSchema } from '@/lib/seo/schema'
import { absoluteUrl, DEFAULT_OPEN_GRAPH } from '@/lib/seo/site'

export const metadata: Metadata = {
  title: 'Compliance Guides for Indian Businesses | ComplianceCheck',
  description:
    'Plain-English guides on Indian compliance — Labour Codes 2025, the DPDP Act 2023, POSH, PF/ESI, GST and state-wise requirements. Written for founders and HR teams.',
  alternates: { canonical: absoluteUrl('/blog') },
  openGraph: {
    ...DEFAULT_OPEN_GRAPH,
    title: 'Compliance Guides for Indian Businesses | ComplianceCheck',
    description:
      'Plain-English guides on Indian compliance for founders and HR teams.',
    url: absoluteUrl('/blog'),
    siteName: 'ComplianceCheck',
    locale: 'en_IN',
    type: 'website',
  },
}

export default function BlogIndexPage() {
  const posts = getAllPosts()
  const bySlug = new Map(posts.map((p) => [p.slug, p]))
  const featured = FEATURED_POST_SLUGS.map((slug) => bySlug.get(slug)).filter((p): p is PostMeta => !!p)
  const groups = CLUSTER_HUBS.map((hub) => ({ hub, posts: getClusterPosts(hub.key) })).filter((g) => g.posts.length > 0)

  return (
    <ContentShell>
      <JsonLd
        data={breadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Guides', path: '/blog' },
        ])}
      />
      <main className="mx-auto max-w-5xl px-4 py-12">
        <header className="mb-8 max-w-3xl">
          <h1 className="text-4xl font-bold text-gray-900 dark:text-gray-100">
            Compliance Guides
          </h1>
          <p className="mt-3 text-lg text-gray-600 dark:text-gray-400">
            Plain-English explainers on Indian compliance for founders and HR teams, grouped by topic.
          </p>
        </header>

        <section
          aria-labelledby="free-check"
          className="mb-10 flex flex-col gap-4 rounded-xl border border-primary/30 bg-primary/5 p-6 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <h2 id="free-check" className="text-xl font-bold text-gray-900 dark:text-gray-100">
              Not sure where you stand?
            </h2>
            <p className="mt-1 text-gray-700 dark:text-gray-300">
              Pick one of {ASSESSMENT_META.length} assessments and get your compliance score and top gaps free.
            </p>
          </div>
          <Link
            href="/#assessments"
            className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-md bg-primary px-5 py-2.5 font-medium text-white hover:bg-primary-dark"
          >
            See the free assessments →
          </Link>
        </section>

        <section aria-labelledby="topics" className="mb-12">
          <h2 id="topics" className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
            Browse by topic
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {groups.map(({ hub, posts: clusterPosts }) => (
              <li key={hub.key}>
                <Link
                  href={hubPath(hub.key)}
                  className="group flex h-full flex-col rounded-lg border border-neutral-200 p-4 hover:border-primary dark:border-gray-800"
                >
                  <span className="font-semibold text-gray-900 group-hover:text-primary dark:text-gray-100">
                    {hub.name}
                  </span>
                  <span className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                    {clusterPosts.length} guides
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {featured.length > 0 && (
          <section aria-labelledby="most-read" className="mb-12">
            <h2 id="most-read" className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
              Most-read guides
            </h2>
            <PostCardGrid posts={featured} />
          </section>
        )}

        {groups.map(({ hub, posts: clusterPosts }) => (
          <section key={hub.key} aria-labelledby={`group-${hub.key}`} className="mb-10 border-t border-neutral-200 pt-8 dark:border-gray-800">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`group-${hub.key}`} className="text-2xl font-bold text-gray-900 dark:text-gray-100">
                {hub.name}
              </h2>
              <Link href={hubPath(hub.key)} className="text-sm font-medium text-primary hover:underline">
                Topic overview →
              </Link>
            </div>
            <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
              {clusterPosts.map((post) => (
                <li key={post.slug}>
                  <Link href={`/blog/${post.slug}`} className="text-gray-800 hover:text-primary hover:underline dark:text-gray-200">
                    {post.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </ContentShell>
  )
}
