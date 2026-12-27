import { describe, it, expect } from 'vitest'
import { readdirSync, readFileSync } from 'fs'
import path from 'path'

// The saved email decides who owns an Auto Dealer report. Only /contact may
// write it: it refuses (409) to replace an email that is already saved.
describe('Auto Dealer report owner', () => {
  it('is written by the contact route only', () => {
    const api = path.resolve(__dirname, '../../src/app/api')
    const writers = (readdirSync(api, { recursive: true }) as string[])
      .filter((f) => /route\.tsx?$/.test(f))
      .filter((f) => /\buser_email:\s*(?!null|a\.)\S/.test(readFileSync(path.join(api, f), 'utf8')))
      .map((f) => f.split(path.sep).join('/'))
      // admin/stats only maps the column for display
      .filter((f) => !f.startsWith('admin/'))
    expect(writers).toEqual(['assessment/auto-dealer/contact/route.ts'])
  })
})
