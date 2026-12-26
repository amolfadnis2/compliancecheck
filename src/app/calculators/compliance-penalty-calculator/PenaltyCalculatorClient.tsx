'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'
import { BookOpen, RefreshCw, ShieldAlert } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AssessmentHeader } from '@/components/assessment/assessment-header'
import { InputForm, type FormValues } from './components/InputForm'
import { PenaltyList } from './components/PenaltyList'
import { NextAssessment } from './components/NextAssessment'
import { EmailGate } from './components/EmailGate'
import { DisclaimerBox } from './components/DisclaimerBox'
import { FAQ_ITEMS } from '@/lib/calculators/penalty-exposure/faq-content'
import { calculateExposure } from '@/lib/calculators/penalty-exposure/calculator'
import { TURNOVER_BAND_TO_CR, type PenaltyExposureResult, type BusinessInput } from '@/lib/calculators/penalty-exposure/types'
import { PENALTIES_CHECKED_ON } from '@/lib/calculators/penalty-exposure/rules'
import { formatReviewDate } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { analytics } from '@/lib/analytics'

const DEFAULT_FORM: FormValues = {
  state: '',
  employeeCount: 0,
  industry: 'it',
  turnoverBand: '40L-2cr',
  processesPersonalData: false,
}

export default function PenaltyCalculatorClient() {
  const [form, setForm] = useState<FormValues>(DEFAULT_FORM)
  const [result, setResult] = useState<PenaltyExposureResult | null>(null)
  const [businessInput, setBusinessInput] = useState<BusinessInput | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [openFAQ, setOpenFAQ] = useState<number | null>(null)

  const handleCalculate = useCallback(() => {
    setIsLoading(true)

    const input: BusinessInput = {
      state: form.state,
      employeeCount: form.employeeCount,
      industry: form.industry,
      annualTurnoverCr: TURNOVER_BAND_TO_CR[form.turnoverBand],
      processesPersonalData: form.processesPersonalData,
    }

    // Small artificial delay so the button feedback is visible
    setTimeout(() => {
      const exposure = calculateExposure(input)
      setResult(exposure)
      setBusinessInput(input)
      setIsLoading(false)

      analytics.penaltyCalculatorCompleted({
        employee_count: input.employeeCount,
        industry: input.industry,
        turnover_band: form.turnoverBand,
        processes_personal_data: input.processesPersonalData,
        highest_fine: exposure.highest?.maxFine ?? null,
        penalties_applicable: exposure.current.length,
        main_assessment: exposure.mainAssessment,
      })

      // Scroll to results
      setTimeout(() => {
        document.getElementById('results-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 100)
    }, 400)
  }, [form])

  // Track page view on mount
  useState(() => {
    analytics.penaltyCalculatorViewed()
  })

  const handleReset = () => {
    setResult(null)
    setBusinessInput(null)
    setForm(DEFAULT_FORM)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50 dark:from-gray-950 dark:to-gray-900">
      <AssessmentHeader
        title="ComplianceCheck"
        subtitle="Penalty Calculator"
        badgeText="FREE Tool"
        badgeVariant="free"
      />

      <main className="mx-auto max-w-5xl px-4 py-10">
        {/* Page Hero */}
        <div className="mb-10 text-center">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900 dark:text-white sm:text-4xl">
            Compliance penalty calculator for Indian businesses
          </h1>
          <p className="mt-3 max-w-2xl mx-auto text-lg text-gray-600 dark:text-gray-400">
            Answer 5 questions to see which penalties can apply to a business like yours, with the section
            of the law behind each one. Free, no login.
          </p>
          <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
            Checked against the law on {formatReviewDate(PENALTIES_CHECKED_ON)}
          </p>
          <p className="mt-4">
            <a href="#late-payment-calculator" className="font-medium text-blue-700 underline underline-offset-2 dark:text-blue-400">
              Paid PF or ESIC late? Work out the interest and damages
            </a>
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-5">
          {/* Left: Input Form */}
          <div className="lg:col-span-2">
            <Card className="sticky top-20">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ShieldAlert className="h-5 w-5 text-blue-600" />
                  Your business
                </CardTitle>
              </CardHeader>
              <CardContent>
                <InputForm
                  values={form}
                  onChange={setForm}
                  onCalculate={handleCalculate}
                  isLoading={isLoading}
                />
              </CardContent>
            </Card>
          </div>

          {/* Right: Results */}
          <div className="lg:col-span-3 space-y-6" id="results-section">
            {!result && (
              <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-gray-200 bg-gray-50/50 py-20 text-center dark:border-gray-700 dark:bg-gray-800/20">
                <ShieldAlert className="mb-3 h-12 w-12 text-gray-300 dark:text-gray-600" />
                <p className="font-medium text-gray-500 dark:text-gray-400">
                  Fill in your business details and click &ldquo;Show my penalties&rdquo;
                </p>
                <p className="mt-1 text-sm text-gray-400 dark:text-gray-500">
                  Results appear here instantly
                </p>
              </div>
            )}

            {result && businessInput && (
              <>
                <div>
                  <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                    {result.current.length} penalties can apply to a business like yours today
                  </h2>
                  {result.highest?.maxFine != null && (
                    <p className="mt-2 text-gray-700 dark:text-gray-300">
                      Of the amounts we have confirmed, the highest fine for a first offence is{' '}
                      <strong className="text-red-700 dark:text-red-400">{formatPrice(result.highest.maxFine)}</strong>:{' '}
                      {result.highest.violation} ({result.highest.law}).
                    </p>
                  )}
                </div>
                <DisclaimerBox />

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Can apply today</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <PenaltyList rules={result.current} />
                  </CardContent>
                </Card>

                {result.upcoming.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle className="text-base">
                        Starts {formatReviewDate(result.upcoming[0].startsOn!)}
                      </CardTitle>
                      <p className="text-sm text-gray-600 dark:text-gray-400">
                        These duties have not started yet, so these fines cannot be charged for them today.
                      </p>
                    </CardHeader>
                    <CardContent>
                      <PenaltyList rules={result.upcoming} />
                    </CardContent>
                  </Card>
                )}

                <NextAssessment main={result.mainAssessment} others={result.otherAssessments} placement="result" />

                <div className="flex items-center justify-between text-sm text-gray-500">
                  <Link
                    href="/calculators/compliance-penalty-calculator/methodology"
                    className="flex items-center gap-1 text-blue-600 hover:underline dark:text-blue-400"
                  >
                    <BookOpen className="h-4 w-4" />
                    Where each figure comes from
                  </Link>
                  <button
                    onClick={handleReset}
                    className="flex items-center gap-1 text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Start again
                  </button>
                </div>

                <EmailGate input={businessInput} result={result} />
              </>
            )}
          </div>
        </div>

        {/* FAQ Section */}
        <section className="mt-16">
          <h2 className="mb-6 text-2xl font-bold text-gray-900 dark:text-white">
            Frequently Asked Questions
          </h2>
          <div className="divide-y divide-gray-200 dark:divide-gray-700">
            {FAQ_ITEMS.map((item, idx) => (
              <div key={idx} className="py-4">
                <button
                  className="flex w-full items-center justify-between gap-4 text-left"
                  onClick={() => setOpenFAQ(openFAQ === idx ? null : idx)}
                  aria-expanded={openFAQ === idx}
                >
                  <span className="font-medium text-gray-900 dark:text-white">
                    {item.question}
                  </span>
                  <span className="flex-shrink-0 text-gray-400 dark:text-gray-500">
                    {openFAQ === idx ? '−' : '+'}
                  </span>
                </button>
                {openFAQ === idx && (
                  <p className="mt-3 text-sm leading-relaxed text-gray-600 dark:text-gray-400">
                    {item.answer}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}
