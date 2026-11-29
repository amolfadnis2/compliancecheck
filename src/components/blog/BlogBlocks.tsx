/**
 * Small server-rendered building blocks shared by blog posts, topic hubs,
 * the /blog index and the state data pages.
 */

import Link from 'next/link'
import type { PostMeta } from '@/lib/blog/posts'
import { BLOG_CALCULATORS, type BlogCalculator } from '@/lib/blog/cta-map'

export interface Crumb {
  name: string
  path: string
}

/** Visible breadcrumb trail; pair it with breadcrumbSchema() for JSON-LD. */
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-6 text-sm text-gray-500 dark:text-gray-400">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => {
          const last = i === items.length - 1
          return (
            <li key={item.path} className="flex items-center gap-2">
              {last ? (
                <span aria-current="page" className="line-clamp-1 text-gray-700 dark:text-gray-300">
                  {item.name}
                </span>
              ) : (
                <>
                  <Link href={item.path} className="hover:text-primary hover:underline">
                    {item.name}
                  </Link>
                  <span aria-hidden="true">›</span>
                </>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** Link card to one of the free calculators. */
export function CalculatorCard({ calculator }: { calculator: BlogCalculator }) {
  const c = BLOG_CALCULATORS[calculator]
  return (
    <Link
      href={c.href}
      className="group flex h-full flex-col rounded-lg border border-neutral-200 p-4 hover:border-primary dark:border-gray-800"
    >
      <span className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
        Free tool
      </span>
      <span className="mt-1 font-semibold text-gray-900 group-hover:text-primary dark:text-gray-100">
        {c.name} →
      </span>
      <span className="mt-1 text-sm text-gray-600 dark:text-gray-400">{c.blurb}</span>
    </Link>
  )
}

/** Grid of post cards (title + description). */
export function PostCardGrid({ posts, headingLevel = 'h3' }: { posts: PostMeta[]; headingLevel?: 'h2' | 'h3' }) {
  const Heading = headingLevel
  return (
    <ul className="grid gap-4 sm:grid-cols-2">
      {posts.map((post) => (
        <li key={post.slug}>
          <Link
            href={`/blog/${post.slug}`}
            className="group block h-full rounded-lg border border-neutral-200 p-4 hover:border-primary dark:border-gray-800"
          >
            <Heading className="font-semibold leading-snug text-gray-900 group-hover:text-primary dark:text-gray-100">
              {post.title}
            </Heading>
            <p className="mt-2 line-clamp-3 text-sm text-gray-600 dark:text-gray-400">{post.description}</p>
          </Link>
        </li>
      ))}
    </ul>
  )
}
