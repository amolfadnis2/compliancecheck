const ASSESSMENT_HREF = /^(?:https:\/\/compliancecheck\.co\.in)?\/(?:assessment|assessments\/landing)\/[a-z-]+\/?$/

/**
 * Add `?src=blog&post=<slug>` to in-body links that point at an assessment, so
 * starts from hand-written links inside posts are attributed to the post too.
 * Links that already have a query string are left alone.
 */
export function withBlogAttribution(href: string, postSlug: string): string {
  if (!ASSESSMENT_HREF.test(href)) return href
  return `${href}?${new URLSearchParams({ src: 'blog', post: postSlug }).toString()}`
}
