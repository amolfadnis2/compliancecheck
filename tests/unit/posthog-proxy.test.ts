import { describe, it, expect } from 'vitest'
import { readFileSync } from 'fs'
import path from 'path'

// The PostHog /ingest proxy must be a Netlify edge redirect (status 200),
// not only a Next.js rewrite: on Netlify the rewrite runs in a function that
// breaks gzip-compressed event batches (every batch got HTTP 400 from
// 29 Nov 2026 and analytics went dark).
const toml = readFileSync(path.resolve(__dirname, '../../netlify.toml'), 'utf8')

type Rule = { from: string; to: string; status: string; force: string }
const rules: Rule[] = toml
  .split('[[redirects]]')
  .slice(1)
  .map((block) => {
    const get = (k: string) => block.match(new RegExp(`^\\s*${k}\\s*=\\s*"?([^"\\n]*)"?`, 'm'))?.[1] ?? ''
    return { from: get('from'), to: get('to'), status: get('status'), force: get('force') }
  })

describe('PostHog reverse proxy in netlify.toml', () => {
  const ingest = rules.filter((r) => r.from.startsWith('/ingest/'))

  it('proxies static assets, remote config and the API', () => {
    expect(ingest.map((r) => [r.from, r.to])).toEqual([
      ['/ingest/static/*', 'https://us-assets.i.posthog.com/static/:splat'],
      ['/ingest/array/*', 'https://us-assets.i.posthog.com/array/:splat'],
      ['/ingest/*', 'https://us.i.posthog.com/:splat'],
    ])
  })

  it('serves every rule as a forced 200 proxy, not a redirect', () => {
    for (const r of ingest) {
      expect(r.status).toBe('200')
      expect(r.force).toBe('true')
    }
  })

  it('puts the asset rules before the catch-all', () => {
    const catchAll = rules.findIndex((r) => r.from === '/ingest/*')
    const assets = rules.findIndex((r) => r.from === '/ingest/static/*')
    expect(assets).toBeGreaterThanOrEqual(0)
    expect(assets).toBeLessThan(catchAll)
  })
})
