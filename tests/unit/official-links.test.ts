import { describe, it, expect } from 'vitest'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { LABOUR_CODE_TEXT } from '@/lib/constants/official-links'

// labour.gov.in was rebuilt in 2026: old /sites/default/files/... PDFs return
// 404 and any other old path (e.g. /gratuity) returns an empty page with a 200
// status, so a paid report's "official link" led nowhere (week 2026-52). Rules
// must use LABOUR_CODE_TEXT (the Codes' PDFs) or the bare home page.
const RULE_DIRS = ['src/lib/assessments', 'src/lib/pdf']

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f)
    return statSync(p).isDirectory() ? files(p) : p.endsWith('.ts') ? [p] : []
  })
}

describe('official links to labour.gov.in', () => {
  it('uses only the Code PDFs or the home page', () => {
    const allowed = new Set<string>(Object.values(LABOUR_CODE_TEXT))
    const bad: string[] = []
    for (const f of RULE_DIRS.flatMap(files)) {
      for (const m of readFileSync(f, 'utf8').matchAll(/https?:\/\/(?:www\.)?labour\.gov\.in[^'"`\s)]*/g)) {
        const url = m[0].replace(/\/$/, '')
        if (!allowed.has(url) && !/^https?:\/\/(www\.)?labour\.gov\.in$/.test(url)) bad.push(`${f}: ${url}`)
      }
    }
    expect(bad).toEqual([])
  })

  it('points every Code at the static uploads on www.labour.gov.in', () => {
    for (const url of Object.values(LABOUR_CODE_TEXT)) {
      expect(url).toMatch(/^https:\/\/www\.labour\.gov\.in\/static\/uploads\/\d{4}\/\d{2}\/[0-9a-f]{32}\.pdf$/)
    }
  })
})
