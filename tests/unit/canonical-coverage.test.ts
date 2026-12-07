import { readdirSync, readFileSync, existsSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Every page must declare its own canonical, in its page.tsx or a layout.tsx in the
 * same route folder. A canonical inherited from a parent layout points at the parent
 * URL, so it does not count. Pages that build metadata through a shared helper are
 * matched by that helper's name.
 */
const APP = join(process.cwd(), 'src/app')
const HELPERS = ['canonical', 'clusterHubMetadata']

function pages(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return name === 'api' ? [] : pages(p)
    return name === 'page.tsx' ? [p] : []
  })
}

describe('canonical coverage', () => {
  it('every page declares a self-referencing canonical', () => {
    const missing = pages(APP).filter((page) => {
      const dir = page.slice(0, -'page.tsx'.length)
      const files = [page, join(dir, 'layout.tsx')].filter(existsSync)
      return !files.some((f) => HELPERS.some((h) => readFileSync(f, 'utf8').includes(h)))
    })
    expect(missing.map((p) => relative(APP, p))).toEqual([])
  })
})
