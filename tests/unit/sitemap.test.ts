import { readdirSync, statSync, existsSync } from 'fs'
import path from 'path'
import { describe, expect, it, vi } from 'vitest'
import { FALLBACK_LOADED } from '@/lib/calculators/epf/defaults'

// The real loader reads Supabase through next/cache; the fallback is enough here.
vi.mock('@/lib/calculators/epf/params.server', () => ({
  loadEpfParams: async () => FALLBACK_LOADED,
}))

import sitemap from '@/app/sitemap'
import { getAllPosts, postLastModified } from '@/lib/blog/posts'
import { CLUSTER_HUBS, hubPath } from '@/lib/blog/clusters'
import { SITE_URL } from '@/lib/seo/site'

/** Every public calculator route: each folder under src/app/calculator(s) with a page.tsx. */
function calculatorRoutes(): string[] {
  const routes: string[] = []
  for (const base of ['calculator', 'calculators']) {
    const dir = path.join(process.cwd(), 'src/app', base)
    for (const name of readdirSync(dir)) {
      const full = path.join(dir, name)
      if (statSync(full).isDirectory() && existsSync(path.join(full, 'page.tsx'))) routes.push(`/${base}/${name}`)
    }
  }
  return routes
}

describe('sitemap', () => {
  it('lists every calculator, blog post and topic hub', async () => {
    const urls = new Set((await sitemap()).map((e) => e.url))
    const expected = [
      ...calculatorRoutes(),
      ...getAllPosts().map((p) => `/blog/${p.slug}`),
      ...CLUSTER_HUBS.map((h) => hubPath(h.key)),
      '/how-it-works',
    ].map((p) => `${SITE_URL}${p}`)

    expect(expected.filter((u) => !urls.has(u))).toEqual([])
    expect(urls.has(`${SITE_URL}/guides/gst`)).toBe(true)
    expect(urls.has(`${SITE_URL}/calculator/gst-late-fee`)).toBe(true)
  })

  it('dates each post by its latest change: published, reviewed or updated', async () => {
    const byUrl = new Map((await sitemap()).map((e) => [e.url, e.lastModified]))
    for (const p of getAllPosts()) expect(byUrl.get(`${SITE_URL}/blog/${p.slug}`), p.slug).toBe(postLastModified(p))
    const base = { title: 't', description: 'd', date: '2026-01-01', lastReviewed: '2026-03-01' }
    expect(postLastModified({ ...base, updated: '2026-04-01' })).toBe('2026-04-01')
    expect(postLastModified({ ...base, updated: '2026-02-01' })).toBe('2026-03-01')
  })

  it('has no duplicate URLs', async () => {
    const urls = (await sitemap()).map((e) => e.url)
    expect(urls.length).toBe(new Set(urls).size)
  })
})
