import { describe, expect, it } from 'vitest'
import { forcedThemeFor } from '@/lib/theme/forced-theme'

// Assessment and results pages use light colours only. In the site's default
// dark theme their headings turned dark-on-dark, including the contact step.
describe('forcedThemeFor', () => {
  it.each(['/assessment/statutory-health', '/assessment/posh', '/results/abc-123', '/results/demo'])(
    'forces light on %s',
    (path) => expect(forcedThemeFor(path)).toBe('light')
  )

  it.each(['/', '/assessments/landing/dpdp-gap-assessment', '/blog/some-post', '/calculator/ctc', null])(
    'leaves the visitor’s theme alone on %s',
    (path) => expect(forcedThemeFor(path)).toBeUndefined()
  )

  it('keeps How it works light: its example cards have no dark colours', () => {
    expect(forcedThemeFor('/how-it-works')).toBe('light')
  })
})
