'use client'

/**
 * Fires `assessment_landing_view` exactly once per landing-page load, with
 * assessment_slug, entry_source, referrer_path and post_slug, and stores the
 * attribution so `assessment_started` on the app page can reuse it.
 * Render it once on each /assessments/landing/* page.
 */

import { useEffect, useRef } from 'react'
import { analytics } from '@/lib/analytics'
import { captureLandingAttribution } from '@/lib/analytics/entry-source'
import type { AssessmentType } from '@/lib/constants/assessment-types'

export function AssessmentLandingTracker({ type }: { type: AssessmentType }) {
  // Refs survive React StrictMode's double effect run in dev, so this stays one event.
  const fired = useRef(false)

  useEffect(() => {
    if (fired.current) return
    fired.current = true
    analytics.assessmentLandingView({ assessment_type: type, ...captureLandingAttribution(type) })
  }, [type])

  return null
}
