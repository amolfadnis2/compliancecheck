'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { analytics } from '@/lib/analytics'
import type { AssessmentType } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { describeAssessment, getAssessmentMeta } from '@/lib/seo/assessment-meta'

interface Props {
  main: AssessmentType
  others?: AssessmentType[]
  /** Which result the button sits under, for analytics. */
  placement: 'result' | 'late_payment'
}

/** One main button to the best-matching assessment, at its real price. */
export function NextAssessment({ main, others = [], placement }: Props) {
  const details = (type: AssessmentType) => describeAssessment(getAssessmentMeta(type))
  const a = details(main)
  const track = (type: AssessmentType, position: 'main' | 'other') => () =>
    analytics.penaltyAssessmentCtaClicked({ assessment_type: type, placement, position })

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-5 dark:border-blue-800 dark:bg-blue-950/40">
      <h3 className="text-lg font-bold text-gray-900 dark:text-white">
        {placement === 'result' ? 'Do any of these apply to you?' : 'Is anything else overdue?'}
      </h3>
      <p className="mt-1 text-sm text-gray-700 dark:text-gray-300">
        The {a.name} asks about what you actually do and shows your gaps.
      </p>
      <Button asChild size="lg" className="mt-4 h-auto min-h-[44px] w-full whitespace-normal bg-blue-700 py-3 text-white hover:bg-blue-800">
        <Link href={a.assessmentPath} onClick={track(main, 'main')} data-testid="main-assessment">
          Start the {a.name}
          <ArrowRight className="ml-2 h-4 w-4 shrink-0" aria-hidden />
        </Link>
      </Button>
      <p className="mt-2 text-center text-sm text-gray-600 dark:text-gray-400">
        {a.isFree ? 'Free' : `Free score and top gaps. Full report ${formatPrice(a.pricePaise / 100)}, one-time.`}
      </p>
      {others.length > 0 && (
        <div className="mt-4 border-t border-blue-200 pt-3 text-sm dark:border-blue-800">
          <p className="text-gray-700 dark:text-gray-300">Also relevant to your result:</p>
          <ul className="mt-1">
            {others.map((type) => {
              const o = details(type)
              return (
                <li key={type}>
                  <Link
                    href={o.assessmentPath}
                    onClick={track(type, 'other')}
                    className="inline-block py-1.5 font-medium text-blue-700 hover:underline dark:text-blue-400"
                  >
                    {o.name}
                  </Link>
                  {!o.isFree && (
                    <span className="text-gray-600 dark:text-gray-400"> (full report {formatPrice(o.pricePaise / 100)})</span>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
