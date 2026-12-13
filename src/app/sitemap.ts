import { MetadataRoute } from 'next'
import { ASSESSMENT_META, describeAssessment } from '@/lib/seo/assessment-meta'
import { getAllPosts } from '@/lib/blog/posts'
import { getAllStateSlugs, getStateBySlug, getStateCompliance } from '@/lib/content/state-compliance'
import { ASSESSMENT_LAST_REVIEWED, ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { SITE_URL } from '@/lib/seo/site'
import { PAYROLL_RULES_LAST_REVIEWED } from '@/lib/calculators/payroll-statutory-calculator'
import { GRATUITY_RULES_LAST_REVIEWED } from '@/lib/calculators/gratuity-calculator'
import { GST_RULES_LAST_REVIEWED } from '@/lib/calculators/gst/constants'
import { loadEpfParams } from '@/lib/calculators/epf/params.server'
import { CLUSTER_HUBS, getClusterPosts, hubPath } from '@/lib/blog/clusters'
import { getPublishedPtStates } from '@/lib/content/professional-tax'
import { getPublishedMinimumWageStates } from '@/lib/content/minimum-wage'

/** Latest ISO date in a list (undefined when empty). */
function latest(dates: (string | null | undefined)[]): string | undefined {
  return dates.filter((d): d is string => !!d).sort().at(-1)
}

/**
 * Next.js 14 Dynamic Sitemap Generator (/sitemap.xml)
 *
 * Assessment + landing URLs are derived from the assessment-meta single source
 * of truth (CLAUDE.md §9); blog posts and programmatic state guides are appended
 * automatically so new content is discoverable without editing this file.
 *
 * Excluded: auth, API, admin, and dynamic result pages (see robots.ts).
 */

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // PF calculator: lastModified = when its statutory params were last verified.
  const epf = await loadEpfParams()
  const posts = getAllPosts()

  // lastModified is only set where a real content date exists (blog frontmatter,
  // calculator rules review date). Never use the build time.
  const staticPages: MetadataRoute.Sitemap = [
    { url: SITE_URL, changeFrequency: 'weekly', priority: 1.0 },
    // Shows the GST walkthrough + sample report, so it changes when GST content is reviewed.
    { url: `${SITE_URL}/how-it-works`, lastModified: ASSESSMENT_LAST_REVIEWED[ASSESSMENT_TYPES.GST_COMPLIANCE], changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/for-professionals`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${SITE_URL}/blog`, lastModified: latest(posts.map((p) => p.lastReviewed ?? p.date)), changeFrequency: 'weekly', priority: 0.9 },
    // Calculators - high-traffic free tools
    { url: `${SITE_URL}/calculator/ctc`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/calculator/gratuity`, lastModified: GRATUITY_RULES_LAST_REVIEWED, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/calculator/pf`, lastModified: epf.verifiedAt, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/calculator/pf-esi-pt`, lastModified: PAYROLL_RULES_LAST_REVIEWED, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/calculators/compliance-penalty-calculator`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/calculator/gst`, lastModified: GST_RULES_LAST_REVIEWED, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/calculator/gst-registration`, lastModified: GST_RULES_LAST_REVIEWED, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/calculator/gst-late-fee`, lastModified: GST_RULES_LAST_REVIEWED, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${SITE_URL}/calculators/compliance-penalty-calculator/methodology`, changeFrequency: 'monthly', priority: 0.8 },
    // Utility / legal
    { url: `${SITE_URL}/about`, changeFrequency: 'monthly', priority: 0.6 },
    { url: `${SITE_URL}/contact`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${SITE_URL}/documents/employee-consent`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${SITE_URL}/privacy`, changeFrequency: 'yearly', priority: 0.5 },
    { url: `${SITE_URL}/terms`, changeFrequency: 'yearly', priority: 0.5 },
  ]

  // Landing pages, from the single source of truth. The /assessment/* app
  // pages are noindex (they duplicate the landing pages) so they are omitted.
  const assessmentPages: MetadataRoute.Sitemap = ASSESSMENT_META.map((meta) => {
    const d = describeAssessment(meta)
    return {
      url: `${SITE_URL}${d.landingPath}`,
      lastModified: ASSESSMENT_LAST_REVIEWED[meta.type],
      changeFrequency: 'monthly' as const,
      priority: 0.85,
    }
  })

  // Blog posts.
  const blogPages: MetadataRoute.Sitemap = posts.map((post) => ({
    url: `${SITE_URL}/blog/${post.slug}`,
    lastModified: post.lastReviewed ?? post.date,
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  // Programmatic state guides (index + one page per state).
  const stateGuidePages: MetadataRoute.Sitemap = getAllStateSlugs().map((slug) => {
    const state = getStateBySlug(slug)
    const lastReviewed = state ? getStateCompliance(state).lastReviewed : undefined
    return {
      url: `${SITE_URL}/guides/${slug}`,
      ...(lastReviewed ? { lastModified: lastReviewed } : {}),
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    }
  })

  // Topic hubs: lastModified = the most recently reviewed post in the topic.
  const hubPages: MetadataRoute.Sitemap = CLUSTER_HUBS.map((hub) => ({
    url: `${SITE_URL}${hubPath(hub.key)}`,
    lastModified: latest(getClusterPosts(hub.key).map((p) => p.lastReviewed ?? p.date)),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }))

  // State data pages: verified + complete entries only (unverified states 404).
  const pt = getPublishedPtStates()
  const ptPages: MetadataRoute.Sitemap = pt.length === 0 ? [] : [
    { url: `${SITE_URL}/professional-tax`, lastModified: latest(pt.map((e) => e.last_verified)), changeFrequency: 'monthly' as const, priority: 0.7 },
    ...pt.map((e) => ({
      url: `${SITE_URL}/professional-tax/${e.slug}`,
      lastModified: e.last_verified ?? undefined,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ]
  const mw = getPublishedMinimumWageStates()
  const minimumWagePages: MetadataRoute.Sitemap = mw.length === 0 ? [] : [
    { url: `${SITE_URL}/minimum-wage`, lastModified: latest(mw.map((e) => e.last_verified)), changeFrequency: 'monthly' as const, priority: 0.7 },
    ...mw.map((e) => ({
      url: `${SITE_URL}/minimum-wage/${e.slug}`,
      lastModified: e.last_verified ?? undefined,
      changeFrequency: 'monthly' as const,
      priority: 0.6,
    })),
  ]

  return [
    ...staticPages,
    ...assessmentPages,
    ...blogPages,
    ...hubPages,
    ...ptPages,
    ...minimumWagePages,
    { url: `${SITE_URL}/guides`, changeFrequency: 'monthly', priority: 0.7 },
    ...stateGuidePages,
  ]
}
