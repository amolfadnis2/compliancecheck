import Link from 'next/link'
import { AssessmentHeader } from '@/components/assessment/assessment-header'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { RULES_2026_27, formatInr, val } from '@/lib/calculators/offer-compare'
import { CtcCalculator } from './CtcCalculator'

// Static page, rebuilt daily so the default joining date stays current.
export const revalidate = 86400

/** First day of next month in IST (yyyy-mm-dd): the default joining date. */
function nextMonthIst(now = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: 'numeric' }).formatToParts(now)
  const y = Number(parts.find((p) => p.type === 'year')!.value)
  const m = Number(parts.find((p) => p.type === 'month')!.value)
  const [ny, nm] = m === 12 ? [y + 1, 1] : [y, m + 1]
  return `${ny}-${String(nm).padStart(2, '0')}-01`
}

export default function CtcCalculatorPage() {
  const ceiling = val(RULES_2026_27, 'pf.wageCeiling').slice(-1)[0].amount
  const rebateLimit = val(RULES_2026_27, 'newRegime.rebate').incomeLimit

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900 dark:bg-gray-900 dark:text-gray-100">
      <AssessmentHeader title="ComplianceCheck" subtitle="CTC to In-Hand Calculator" badgeText="FREE Tool" badgeVariant="free" />

      <main id="main" className="mx-auto max-w-[1180px] px-4 pb-16 pt-6 sm:px-5">
        <nav aria-label="Breadcrumb" className="mb-3 text-sm text-gray-600 dark:text-gray-400">
          <Link href="/" className="hover:underline">Home</Link> <span aria-hidden="true">/</span>{' '}
          <Link href="/#free-tools" className="hover:underline">Free tools</Link> <span aria-hidden="true">/</span>{' '}
          <span aria-current="page">CTC calculator</span>
        </nav>
        <h1 className="mb-1.5 text-3xl font-bold leading-tight tracking-tight">CTC to In-Hand Salary Calculator {RULES_2026_27.taxYear}</h1>
        <p className="mb-6 max-w-[70ch] text-gray-700 dark:text-gray-300">
          Turn your CTC into monthly in-hand salary for Tax Year {RULES_2026_27.taxYear}. We work out tax under the old and new regimes and pick the
          better one, with the {formatInr(ceiling)} EPF wage ceiling, the 50% wages rule, HRA in the 8 cities that now get 50%, and no tax up to{' '}
          {formatInr(rebateLimit)} of taxable income in the new regime. Your numbers stay in your browser; nothing is sent to us.
        </p>

        <CtcCalculator defaultJoiningDate={nextMonthIst()} />

        <div className="mt-8">
          <AssessmentCTA assessment={ASSESSMENT_TYPES.STATUTORY_HEALTH} variant="top" postSlug="calculator-ctc" />
        </div>
      </main>
    </div>
  )
}
