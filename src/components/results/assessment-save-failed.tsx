import Link from 'next/link'
import { AlertTriangle, ArrowLeft } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ASSESSMENT_META } from '@/lib/seo/assessment-meta'

// Shown when the DB write failed for a paid assessment (a local_/temp_ fallback
// URL, or an Auto Dealer row /start could not save). We cannot show the payment
// gate (no DB row = no entitlement to associate the payment with), so ask them
// to retry the submission instead.
export function AssessmentSaveFailedPage({
  assessmentType,
  message,
}: {
  assessmentType: string
  /** Replaces the default "answers are still in your browser" line. */
  message?: string
}) {
  const meta = ASSESSMENT_META.find((m) => m.type === assessmentType)
  const href = meta ? `/assessment/${meta.assessmentRoute}` : '/'

  return (
    <div className="min-h-screen bg-gray-50 py-8 px-4">
      <div className="max-w-md mx-auto">
        <Link href="/" className="inline-flex items-center text-gray-600 hover:text-gray-900 mb-6">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Home
        </Link>
        <Card>
          <CardContent className="pt-6 text-center space-y-4">
            <AlertTriangle className="w-10 h-10 text-amber-500 mx-auto" />
            <h1 className="text-lg font-semibold text-gray-900">We couldn&apos;t save your assessment</h1>
            <p className="text-sm text-gray-600">
              {message ?? (
                <>
                  Your answers are still in your browser, but we weren&apos;t able to save them to our servers.
                  Please go back and submit again — it usually takes just a second.
                </>
              )}
            </p>
            <Link href={href}>
              <Button className="w-full bg-blue-700 hover:bg-blue-800">
                Go back and try again
              </Button>
            </Link>
            <p className="text-xs text-gray-400">
              If this keeps happening, email us at contact@compliancecheck.co.in
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
