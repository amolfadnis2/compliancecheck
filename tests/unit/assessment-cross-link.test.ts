import { describe, it, expect, vi, beforeEach } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const capture = vi.hoisted(() => vi.fn())
vi.mock('posthog-js', () => ({
  default: { __loaded: true, capture, register: vi.fn(), unregister: vi.fn(), group: vi.fn() },
}))

vi.stubGlobal('window', {})

import { analytics } from '@/lib/analytics/tracking'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'
import { STATUTORY_HEALTH_QUESTIONS } from '@/lib/assessments/statutory-health-questions'

const root = join(__dirname, '..', '..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('assessment cross-link (State-wise landing -> Statutory Health)', () => {
  beforeEach(() => capture.mockClear())

  it('captures assessment_cross_link_clicked with its props', () => {
    const props = {
      from_type: 'state_wise_compliance' as const,
      to_type: 'statutory_health' as const,
      placement: 'landing_hero' as const,
    }
    expect(ANALYTICS_EVENTS.ASSESSMENT_CROSS_LINK_CLICKED).toBe('assessment_cross_link_clicked')
    analytics.assessmentCrossLinkClicked(props)
    expect(capture).toHaveBeenCalledWith('assessment_cross_link_clicked', props)
  })

  it('the State-wise landing page offers the Statutory Health Check', () => {
    const page = read('src/app/assessments/landing/state-wise-compliance/page.tsx')
    expect(page).toContain('<QuickCheckLink fromType={ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE}')
    const link = read('src/components/site/QuickCheckLink.tsx')
    expect(link).toContain('href="/assessments/landing/statutory-health-check"')
    expect(link).toContain('to_type: ASSESSMENT_TYPES.STATUTORY_HEALTH')
  })

  // The copy says "12 yes/no questions": keep it true if the question set changes.
  it('the stated Statutory Health question count matches the question set', () => {
    const n = STATUTORY_HEALTH_QUESTIONS.length
    expect(n).toBe(12)
    for (const p of [
      'src/components/site/QuickCheckLink.tsx',
      'src/app/assessments/landing/statutory-health-check/page.tsx',
      'src/app/assessment/statutory-health/page.tsx',
    ]) {
      expect(read(p)).toContain(`${n} yes/no questions`)
    }
  })
})
