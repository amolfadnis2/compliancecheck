'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { analytics } from '@/lib/analytics/tracking'
import { getAssessmentDisplayName, type AssessmentType } from '@/lib/constants/assessment-types'
import { getSampleReportPath } from '@/lib/pdf/sample-report-paths'
import { SAMPLE_FIXES } from '@/lib/payment/sample-fixes'

/** The checkout card's anchor on the summary page. */
export const CHECKOUT_ID = 'get-report'

/**
 * The paid report's offer, near the top of the summary: who it is for, the
 * price, and one worked fix from the public sample report. In December 2026
 * the price was only at the bottom, and most visitors never scrolled to it.
 */
export function ReportOffer({
  assessmentType,
  priceINR,
  gapsCount,
  isPartner,
}: {
  assessmentType: AssessmentType
  priceINR: number
  gapsCount: number
  isPartner: boolean
}) {
  const samplePath = getSampleReportPath(assessmentType)
  const fix = gapsCount > 0 ? SAMPLE_FIXES[assessmentType] : undefined
  const price = `₹${priceINR.toLocaleString('en-IN')}`

  const track = (target: 'checkout' | 'sample_report') =>
    analytics.reportOfferClicked({ assessment_type: assessmentType, amount_inr: priceINR, target })

  const goToCheckout = () => {
    track('checkout')
    const card = document.getElementById(CHECKOUT_ID)
    card?.scrollIntoView({ behavior: 'smooth' })
    card?.focus({ preventScroll: true })
  }

  return (
    <Card className="mb-6 border-blue-300" data-testid="report-offer">
      <CardHeader className="pb-3">
        <CardTitle className="text-lg">
          {gapsCount > 0
            ? `How to fix ${gapsCount === 1 ? 'this gap' : `all ${gapsCount} gaps`}`
            : 'Keep a record of what you checked'}
        </CardTitle>
        <p className="text-sm text-gray-700">
          {gapsCount === 0
            ? 'You have no gaps to fix. The detailed report lists every requirement you meet, as a PDF to keep on file.'
            : isPartner
              ? 'The detailed report gives your client the steps, the law and the deadline for each gap, with your firm\u2019s name on it.'
              : 'The detailed report is for whoever has to do the fixing: you, your HR team or your CA. It gives the steps, the law and the deadline for each gap.'}
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button onClick={goToCheckout} className="h-12 bg-blue-700 text-white hover:bg-blue-800">
            Get the detailed report for {price}
          </Button>
          {samplePath && (
            <a
              href={samplePath}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track('sample_report')}
              className="py-2 text-center text-sm font-medium text-blue-700 underline hover:text-blue-800"
            >
              Read the full sample (PDF)
            </a>
          )}
        </div>
        <p className="text-xs text-gray-600">One payment, no subscription. Full refund within 7 days if it is not useful.</p>

        {fix && (
          <div className="rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm">
            <p className="text-xs font-medium text-gray-600">
              Example from our sample {getAssessmentDisplayName(assessmentType)} report, not your result
            </p>
            <p className="mt-1 font-semibold text-gray-900">{fix.title}</p>
            <dl className="mt-2 space-y-1 text-gray-700">
              {[
                ['Law', fix.law],
                ['If you don\u2019t', fix.penalty],
                ['Deadline', fix.deadline],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="inline font-medium text-gray-900">{label}: </dt>
                  <dd className="inline">{value}</dd>
                </div>
              ))}
            </dl>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-gray-700">
              {fix.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
            <p className="mt-1 text-gray-600">
              + {fix.totalSteps - fix.steps.length} more step{fix.totalSteps - fix.steps.length !== 1 ? 's' : ''} in the sample report
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
