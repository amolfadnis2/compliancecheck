import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { MDXRemote } from 'next-mdx-remote/rsc'
import remarkGfm from 'remark-gfm'
import { getPost, getAllPostSlugs, extractBodyFaq } from '@/lib/blog/posts'
import { getBlogCta } from '@/lib/blog/cta-map'
import { getClusterRelatedPosts, getPostCluster, hubPath } from '@/lib/blog/clusters'
import { remarkCtaSlots, TOP_SLOT, INLINE_SLOT } from '@/lib/blog/remark-cta-slots'
import { blogMdxComponents } from '@/components/blog/mdx-components'
import { Breadcrumbs, CalculatorCard, PostCardGrid } from '@/components/blog/BlogBlocks'
import { ContentShell } from '@/components/site/ContentShell'
import { ShareButtons } from '@/components/site/ShareButtons'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { JsonLd } from '@/lib/seo/JsonLd'
import { articleSchema, breadcrumbSchema, faqSchema } from '@/lib/seo/schema'
import { AUTHOR_BIO_PATH, AUTHOR_NAME, absoluteUrl, withSiteSuffix } from '@/lib/seo/site'

interface Params {
  params: { slug: string }
}

export function generateStaticParams() {
  return getAllPostSlugs().map((slug) => ({ slug }))
}

export function generateMetadata({ params }: Params): Metadata {
  const post = getPost(params.slug)
  if (!post) return {}
  const url = absoluteUrl(`/blog/${post.slug}`)
  const description = post.seoDescription ?? post.description
  return {
    title: withSiteSuffix(post.seoTitle ?? post.title),
    description,
    alternates: { canonical: url },
    openGraph: {
      title: post.title,
      description,
      url,
      siteName: 'ComplianceCheck',
      locale: 'en_IN',
      type: 'article',
      publishedTime: post.date,
      modifiedTime: post.lastReviewed ?? post.date,
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description,
    },
  }
}

function formatDate(date: string): string {
  return new Date(date).toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}

export default function BlogPostPage({ params }: Params) {
  const post = getPost(params.slug)
  if (!post) notFound()

  const url = absoluteUrl(`/blog/${post.slug}`)
  const cta = getBlogCta(post.slug, post.relatedAssessment)
  const cluster = getPostCluster(post)
  const relatedPosts = getClusterRelatedPosts(post)
  // FAQPage JSON-LD only from a real FAQ: frontmatter, else an in-body FAQ section.
  const faqForSchema = post.faq && post.faq.length > 0 ? post.faq : extractBodyFaq(post.content)
  const crumbs = [
    { name: 'Home', path: '/' },
    { name: 'Guides', path: '/blog' },
    { name: cluster.name, path: hubPath(cluster.key) },
    { name: post.title, path: `/blog/${post.slug}` },
  ]
  const components = {
    ...blogMdxComponents(post.slug),
    [TOP_SLOT]: () => <AssessmentCTA assessment={cta.assessment} variant="top" postSlug={post.slug} hook={cta.hook} />,
    [INLINE_SLOT]: () => <AssessmentCTA assessment={cta.assessment} variant="inline" postSlug={post.slug} hook={cta.hook} />,
  }

  return (
    <ContentShell>
      <JsonLd
        data={articleSchema({
          title: post.title,
          description: post.description,
          url: `/blog/${post.slug}`,
          datePublished: post.date,
          dateModified: post.lastReviewed,
          image: `/blog/${post.slug}/opengraph-image`,
        })}
      />
      <JsonLd data={breadcrumbSchema(crumbs)} />
      {faqForSchema.length > 0 && <JsonLd data={faqSchema(faqForSchema)} />}

      <article className="mx-auto max-w-3xl px-4 py-12">
        <Breadcrumbs items={crumbs} />
        <header className="mb-8">
          <h1 className="text-4xl font-bold leading-tight text-gray-900 dark:text-gray-100">
            {post.title}
          </h1>
          <p className="mt-4 text-lg text-gray-600 dark:text-gray-400">{post.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-gray-400">
            <Link href={AUTHOR_BIO_PATH} className="hover:underline">
              {AUTHOR_NAME}
            </Link>
            <span>·</span>
            <span>Published {formatDate(post.date)}</span>
            {post.lastReviewed && post.lastReviewed !== post.date && (
              <>
                <span>·</span>
                <span>Last updated {formatDate(post.lastReviewed)}</span>
              </>
            )}
          </div>
        </header>

        <div>
          <MDXRemote
            source={post.content}
            components={components}
            options={{ mdxOptions: { remarkPlugins: [remarkGfm, remarkCtaSlots] } }}
          />
        </div>

        {post.faq && post.faq.length > 0 && (
          <section className="mt-10">
            <h2 className="mt-10 mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
              Frequently Asked Questions
            </h2>
            <dl className="space-y-6">
              {post.faq.map((item) => (
                <div key={item.question}>
                  <dt className="font-semibold text-gray-900 dark:text-gray-100">{item.question}</dt>
                  <dd className="mt-2 leading-7 text-gray-700 dark:text-gray-300">{item.answer}</dd>
                </div>
              ))}
            </dl>
          </section>
        )}

        <AssessmentCTA assessment={cta.assessment} variant="end" postSlug={post.slug} />

        {cta.calculator && (
          <div className="my-8 max-w-md">
            <CalculatorCard calculator={cta.calculator} />
          </div>
        )}

        {relatedPosts.length > 0 && (
          <section className="mt-10" aria-labelledby="related-guides">
            <h2 id="related-guides" className="mb-4 text-2xl font-bold text-gray-900 dark:text-gray-100">
              Related guides
            </h2>
            <PostCardGrid posts={relatedPosts} />
            <p className="mt-4 text-sm">
              <Link href={hubPath(cluster.key)} className="font-medium text-primary hover:underline">
                All {cluster.name} guides →
              </Link>
            </p>
          </section>
        )}

        <div className="mt-10 border-t border-neutral-200 dark:border-gray-800 pt-6">
          <ShareButtons url={url} title={post.title} />
        </div>
      </article>
    </ContentShell>
  )
}
