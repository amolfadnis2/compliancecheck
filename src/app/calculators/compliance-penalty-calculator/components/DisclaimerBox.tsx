import { formatReviewDate } from '@/lib/constants/assessment-types'
import { PENALTIES_CHECKED_ON } from '@/lib/calculators/penalty-exposure/rules'

export function DisclaimerBox() {
  return (
    <p className="text-sm text-gray-600 dark:text-gray-400">
      This is what the law allows, not a prediction. The authority decides the actual fine, and
      if you already comply, none of these penalties apply to you. Checked against the law on{' '}
      {formatReviewDate(PENALTIES_CHECKED_ON)}. General information, not legal advice.
    </p>
  )
}
