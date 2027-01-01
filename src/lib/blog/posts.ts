/**
 * Blog/guides content layer — reads MDX files from /content/blog at build time.
 *
 * Server-only (uses fs). Each post is a `.mdx` file with YAML frontmatter:
 *
 *   ---
 *   title: "Labour Codes 2025: what every employer must do"
 *   description: "A plain-English checklist..."
 *   date: "2026-06-20"
 *   lastReviewed: "2026-06-20"
 *   updated: "2026-06-25"              # optional; page edited (links, titles) without a legal re-check
 *   author: "ComplianceCheck Team"
 *   tags: ["labour-code", "compliance"]
 *   relatedAssessment: "labour_code"   # optional AssessmentType for the CTA
 *   related: ["other-post-slug"]        # optional; preferred in "Related guides"
 *   seoTitle: "Shorter <title>"          # optional; defaults to title
 *   seoDescription: "..."               # optional; defaults to description
 *   draft: false                        # optional; drafts are excluded
 *   ---
 */

import fs from 'fs'
import path from 'path'
import matter from 'gray-matter'
import type { AssessmentType } from '@/lib/constants/assessment-types'

export interface FaqItem {
  question: string
  answer: string
}

export interface PostFrontmatter {
  title: string
  description: string
  date: string
  /** Date the facts were last checked against the law. Never bump it for copy or link edits. */
  lastReviewed?: string
  /** Date of the last page edit that was not a legal review. Only feeds the sitemap. */
  updated?: string
  author?: string
  tags?: string[]
  relatedAssessment?: AssessmentType
  related?: string[]
  /** Optional <title> override (keep under ~45 chars so the " | ComplianceCheck" suffix fits in 60). */
  seoTitle?: string
  /** Optional meta description override (under 155 chars). The visible subtitle stays `description`. */
  seoDescription?: string
  draft?: boolean
  faq?: FaqItem[]
}

export interface PostMeta extends PostFrontmatter {
  slug: string
}

export interface Post extends PostMeta {
  content: string
}

const BLOG_DIR = path.join(process.cwd(), 'content', 'blog')

function readDir(): string[] {
  if (!fs.existsSync(BLOG_DIR)) return []
  return fs.readdirSync(BLOG_DIR).filter((f) => f.endsWith('.mdx'))
}

function parseFile(filename: string): Post {
  const slug = filename.replace(/\.mdx$/, '')
  const raw = fs.readFileSync(path.join(BLOG_DIR, filename), 'utf8')
  const { data, content } = matter(raw)
  return { slug, content, ...(data as PostFrontmatter) }
}

/** All published posts, newest first. Drafts excluded. */
export function getAllPosts(): PostMeta[] {
  return readDir()
    .map(parseFile)
    .filter((p) => !p.draft)
    .sort((a, b) => (a.date < b.date ? 1 : -1))
    .map(({ content: _content, ...meta }) => meta)
}

/** Sitemap `lastModified`: the latest of published, reviewed and updated. */
export function postLastModified(post: PostFrontmatter): string {
  return [post.date, post.lastReviewed, post.updated].filter((d): d is string => !!d).sort().at(-1)!
}

/** Slugs for generateStaticParams (published only). */
export function getAllPostSlugs(): string[] {
  return getAllPosts().map((p) => p.slug)
}

/**
 * FAQ pairs from an in-body "## Frequently asked questions" section written as
 * `**Question?**` followed by the answer paragraph. Used for FAQPage JSON-LD
 * on the few posts whose FAQ is in the body rather than in `faq` frontmatter.
 */
export function extractBodyFaq(content: string): FaqItem[] {
  const match = content.match(/^## (?:Frequently asked questions|FAQs?)\s*$([\s\S]*?)(?=^## |^---\s*$|(?![\s\S]))/im)
  if (!match) return []
  const items: FaqItem[] = []
  const re = /^\*\*(.+?\?)\*\*\s*\n([\s\S]+?)(?=\n\s*\n|$)/gm
  for (const m of Array.from(match[1].matchAll(re))) {
    const answer = m[2]
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // [text](url) -> text
      .replace(/\*\*?([^*]+)\*\*?/g, '$1')
      .replace(/\s+/g, ' ')
      .trim()
    if (answer) items.push({ question: m[1].trim(), answer })
  }
  return items
}

/** Full post by slug, or null if missing/draft. */
export function getPost(slug: string): Post | null {
  const filename = `${slug}.mdx`
  if (!readDir().includes(filename)) return null
  const post = parseFile(filename)
  if (post.draft) return null
  return post
}

/**
 * Up to `limit` posts for the "Also read" block: the curated `related` slugs
 * first, then the posts sharing the most tags (newest first on ties), then the
 * most recent posts. Excludes the post itself. `pool` (newest first) limits
 * the candidates, e.g. to one topic cluster.
 */
export function getRelatedPosts(post: PostMeta, limit = 4, pool: PostMeta[] = getAllPosts()): PostMeta[] {
  const all = pool.filter((p) => p.slug !== post.slug) // newest first
  const bySlug = new Map(all.map((p) => [p.slug, p]))
  const picked = (post.related ?? [])
    .map((slug) => bySlug.get(slug))
    .filter((p): p is PostMeta => p !== undefined)
    .slice(0, limit)

  const tags = new Set(post.tags ?? [])
  const byTags = all
    .filter((p) => !picked.includes(p))
    .map((p) => ({ p, shared: (p.tags ?? []).filter((t) => tags.has(t)).length }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared) // stable sort keeps newest-first within a score
    .map((x) => x.p)
  for (const p of [...byTags, ...all]) {
    if (picked.length >= limit) break
    if (!picked.includes(p)) picked.push(p)
  }
  return picked
}
