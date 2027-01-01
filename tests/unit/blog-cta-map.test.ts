import { describe, expect, it } from 'vitest'
import { unified } from 'unified'
import remarkParse from 'remark-parse'
import type { Root } from 'mdast'
import { getAllPosts, getPost } from '@/lib/blog/posts'
import { BLOG_CTA_MAP, getBlogCta } from '@/lib/blog/cta-map'
import { CLUSTER_HUBS, FEATURED_POST_SLUGS, getClusterPosts, getClusterRelatedPosts } from '@/lib/blog/clusters'
import { ctaSlotIndexes } from '@/lib/blog/remark-cta-slots'
import { ASSESSMENT_META } from '@/lib/seo/assessment-meta'
import { withBlogAttribution } from '@/lib/blog/attribution'

const posts = getAllPosts()

describe('BLOG_CTA_MAP', () => {
  it('maps every published post', () => {
    const missing = posts.filter((p) => !BLOG_CTA_MAP[p.slug]).map((p) => p.slug)
    expect(missing).toEqual([])
  })

  it('has no entries for posts that no longer exist', () => {
    const slugs = new Set(posts.map((p) => p.slug))
    expect(Object.keys(BLOG_CTA_MAP).filter((s) => !slugs.has(s))).toEqual([])
  })

  it('post-specific hooks are short, filled in and carry no arrow (the component adds it)', () => {
    const hooked = Object.entries(BLOG_CTA_MAP).filter(([, e]) => e.hook)
    expect(posts.filter((p) => !BLOG_CTA_MAP[p.slug]?.hook).map((p) => p.slug)).toEqual([])
    for (const [slug, { hook }] of hooked) {
      expect(hook!.question.trim().length, slug).toBeGreaterThan(20)
      expect(hook!.question.length, slug).toBeLessThanOrEqual(160)
      expect(hook!.action.trim().length, slug).toBeGreaterThan(5)
      expect(hook!.action.length, slug).toBeLessThanOrEqual(40)
      expect(hook!.action, slug).not.toMatch(/→|->/)
    }
  })

  it('only uses real assessments and clusters', () => {
    const types = new Set(ASSESSMENT_META.map((m) => m.type))
    const clusters = new Set(CLUSTER_HUBS.map((c) => c.key))
    for (const entry of Object.values(BLOG_CTA_MAP)) {
      expect(types.has(entry.assessment)).toBe(true)
      expect(clusters.has(entry.cluster)).toBe(true)
    }
  })

  it('falls back to frontmatter for unmapped posts', () => {
    expect(getBlogCta('not-a-post', 'posh')).toEqual({ assessment: 'posh', cluster: 'posh' })
  })
})

describe('every published post', () => {
  it('links to an assessment in its own text', () => {
    const missing = posts.filter((p) => !/\]\((https:\/\/compliancecheck\.co\.in)?\/assessments?\//.test(getPost(p.slug)!.content))
    expect(missing.map((p) => p.slug)).toEqual([])
  })

  it('has a search title of 60 characters or fewer and a description of 155 or fewer', () => {
    const long = posts.filter(
      (p) => (p.seoTitle ?? p.title).length > 60 || (p.seoDescription ?? p.description).length > 155,
    )
    expect(long.map((p) => p.slug)).toEqual([])
  })

  it('has a search title no other post uses', () => {
    const titles = posts.map((p) => (p.seoTitle ?? p.title).toLowerCase())
    expect(titles.filter((t, i) => titles.indexOf(t) !== i)).toEqual([])
  })
})

describe('clusters', () => {
  it('every hub has posts and featured posts exist', () => {
    for (const hub of CLUSTER_HUBS) expect(getClusterPosts(hub.key).length).toBeGreaterThan(0)
    const slugs = new Set(posts.map((p) => p.slug))
    for (const slug of FEATURED_POST_SLUGS) expect(slugs.has(slug)).toBe(true)
  })

  it('hub titles and descriptions fit search-result limits', () => {
    for (const hub of CLUSTER_HUBS) {
      expect(`${hub.title} | ComplianceCheck`.length, hub.key).toBeLessThanOrEqual(60)
      expect(hub.description.length, hub.key).toBeLessThanOrEqual(155)
    }
  })

  it('related guides come from the same cluster and exclude the post', () => {
    const post = posts.find((p) => p.slug === 'posh-act-icc-requirements')!
    const related = getClusterRelatedPosts(post)
    expect(related).toHaveLength(4)
    expect(related.map((p) => p.slug)).not.toContain(post.slug)
    for (const p of related) expect(BLOG_CTA_MAP[p.slug].cluster).toBe('posh')
  })
})

describe('ctaSlotIndexes', () => {
  const parse = (md: string) => unified().use(remarkParse).parse(md) as Root

  it('puts top before the first H2 and inline at a later H2 near 40%', () => {
    const md = ['Intro paragraph.', '## One', 'a'.repeat(200), '## Two', 'b'.repeat(200), '## Three', 'c'.repeat(200), '## Four', 'd'].join('\n\n')
    const tree = parse(md)
    const { top, inline } = ctaSlotIndexes(tree)
    expect(tree.children[top]).toMatchObject({ type: 'heading', depth: 2 })
    expect(top).toBe(1)
    expect(inline).not.toBeNull()
    expect(inline!).toBeGreaterThan(top)
    expect(tree.children[inline!]).toMatchObject({ type: 'heading', depth: 2 })
  })

  it('handles posts without H2s', () => {
    const tree = parse(Array.from({ length: 10 }, (_, i) => `Paragraph ${i}.`).join('\n\n'))
    expect(ctaSlotIndexes(tree)).toEqual({ top: 2, inline: 4 })
  })
})

describe('withBlogAttribution', () => {
  it('tags assessment links only', () => {
    expect(withBlogAttribution('/assessment/posh', 'x')).toBe('/assessment/posh?src=blog&post=x')
    expect(withBlogAttribution('https://compliancecheck.co.in/assessment/dpdp', 'x')).toBe(
      'https://compliancecheck.co.in/assessment/dpdp?src=blog&post=x',
    )
    expect(withBlogAttribution('/assessments/landing/posh-act-compliance', 'x')).toContain('?src=blog')
    expect(withBlogAttribution('/blog/other-post', 'x')).toBe('/blog/other-post')
    expect(withBlogAttribution('/assessment/posh?foo=1', 'x')).toBe('/assessment/posh?foo=1')
  })
})

describe('extractBodyFaq', () => {
  it('reads in-body FAQ sections and only those', async () => {
    const { extractBodyFaq, getPost } = await import('@/lib/blog/posts')
    for (const slug of ['professional-tax-state-wise-guide', 'pf-esi-applicability-employer-guide', 'fssai-license-2026-food-business-guide']) {
      const faq = extractBodyFaq(getPost(slug)!.content)
      expect(faq.length, slug).toBeGreaterThanOrEqual(3)
      for (const item of faq) {
        expect(item.question.endsWith('?')).toBe(true)
        expect(item.answer).not.toMatch(/\*\*|\]\(/)
      }
    }
    expect(extractBodyFaq(getPost('posh-act-icc-requirements')!.content)).toEqual([])
  })
})
