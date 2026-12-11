'use client'

/**
 * "Short on time?" link from a long assessment's landing page to the
 * 12-question Statutory Health Check. Sends `assessment_cross_link_clicked`;
 * the Statutory Health landing page then records `assessment_landing_view`
 * with this page as `referrer_path`.
 */

import Link from 'next/link'
import { analytics } from '@/lib/analytics'
import { ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'

export function QuickCheckLink({ fromType, color }: { fromType: AssessmentType; color?: string }) {
  return (
    <p style={{ marginTop: '14px', fontSize: '15px', color: 'inherit', opacity: 0.9 }}>
      Short on time?{' '}
      <Link
        href="/assessments/landing/statutory-health-check"
        style={{ color: color ?? 'inherit', fontWeight: 600, textDecoration: 'underline' }}
        onClick={() =>
          analytics.assessmentCrossLinkClicked({
            from_type: fromType,
            to_type: ASSESSMENT_TYPES.STATUTORY_HEALTH,
            placement: 'landing_hero',
          })
        }
      >
        Start with the Statutory Health Check: 12 yes/no questions on PF, ESI, PT, gratuity and bonus →
      </Link>
    </p>
  )
}
