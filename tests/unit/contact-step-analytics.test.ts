import { describe, it, expect, vi, beforeEach } from 'vitest'

const capture = vi.hoisted(() => vi.fn())
vi.mock('posthog-js', () => ({
  default: { __loaded: true, capture, register: vi.fn(), unregister: vi.fn(), group: vi.fn() },
}))

vi.stubGlobal('window', {})

import { analytics } from '@/lib/analytics/tracking'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'

const props = { assessment_type: 'dpdp' as const, is_partner: false, questions_answered: 12 }

describe('contact step analytics', () => {
  beforeEach(() => capture.mockClear())

  it('defines the event names', () => {
    expect(ANALYTICS_EVENTS.CONTACT_STEP_VIEWED).toBe('contact_step_viewed')
    expect(ANALYTICS_EVENTS.CONTACT_STEP_SUBMITTED).toBe('contact_step_submitted')
    expect(ANALYTICS_EVENTS.CONTACT_STEP_ABANDONED).toBe('contact_step_abandoned')
  })

  it('captures submitted with exactly the three props', () => {
    analytics.contactStepSubmitted(props)
    expect(capture).toHaveBeenCalledWith('contact_step_submitted', props)
  })

  it('captures viewed and abandoned', () => {
    analytics.contactStepViewed(props)
    analytics.contactStepAbandoned(props)
    expect(capture).toHaveBeenCalledWith('contact_step_viewed', props)
    expect(capture).toHaveBeenCalledWith('contact_step_abandoned', props)
  })
})
