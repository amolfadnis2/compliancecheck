'use client'

import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { trackEvent } from '@/lib/analytics/tracking'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'
import { ASSESSMENT_TYPES, formatReviewDate } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import {
  CURRENT_DAMAGES_FROM,
  calculateLatePayment,
  type LatePaymentResult,
  type LatePaymentScheme,
} from '@/lib/calculators/penalty-exposure/late-payment'
import { NextAssessment } from './NextAssessment'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const FIRST_YEAR = 2015
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground'
const pad = (n: number) => String(n).padStart(2, '0')

export function LatePaymentCalculator() {
  const [scheme, setScheme] = useState<LatePaymentScheme>('pf')
  const [amount, setAmount] = useState('')
  const [month, setMonth] = useState('')
  const [year, setYear] = useState('')
  const [paidOn, setPaidOn] = useState('')
  const [lastYear, setLastYear] = useState(FIRST_YEAR)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<(LatePaymentResult & { scheme: LatePaymentScheme }) | null>(null)

  // Set after load: the page is built ahead of time, so today's date is only known in the browser.
  useEffect(() => {
    const now = new Date()
    setPaidOn(`${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`)
    setYear(String(now.getFullYear()))
    setLastYear(now.getFullYear())
  }, [])

  // A result must never sit next to inputs it was not worked out from.
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setResult(null)
    setError(null)
  }

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const rupees = parseFloat(amount)
    setResult(null)
    if (!Number.isFinite(rupees) || rupees <= 0 || !month || !year || !paidOn) {
      setError('Enter the amount, the wage month and the payment date.')
      return
    }
    const r = calculateLatePayment({ scheme, amount: rupees, wageMonth: `${year}-${month}`, paidOn })
    if (r.daysLate === 0) {
      setError(`Not late: this payment is due on ${formatReviewDate(r.dueDate)}.`)
      return
    }
    setError(null)
    setResult({ ...r, scheme })
    trackEvent(ANALYTICS_EVENTS.CALCULATOR_COMPLETED, {
      calculator_type: 'pf_esic_late_payment',
      scheme,
      days_late: r.daysLate,
      uses_old_scale: r.usesOldScale,
    })
  }

  const schemeName = (s: LatePaymentScheme) => (s === 'pf' ? 'PF' : 'ESIC')

  return (
    <div className="mt-6 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-700 dark:bg-gray-800">
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">What did you pay late?</legend>
          <div className="flex gap-2">
            {(['pf', 'esic'] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={scheme === s}
                onClick={() => change(setScheme)(s)}
                className={`min-h-[44px] flex-1 rounded-lg border px-4 text-sm font-medium ${
                  scheme === s
                    ? 'border-blue-700 bg-blue-700 text-white'
                    : 'border-gray-300 bg-white text-gray-700 hover:border-blue-400 dark:border-gray-600 dark:bg-gray-900 dark:text-gray-300'
                }`}
              >
                {schemeName(s)}
              </button>
            ))}
          </div>
        </fieldset>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1">
            <Label htmlFor="lp-amount">Amount paid late (₹)</Label>
            <Input id="lp-amount" type="number" inputMode="decimal" min="0" placeholder="e.g. 100000" value={amount} onChange={(e) => change(setAmount)(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lp-paid">Date paid, or date you will pay</Label>
            <Input id="lp-paid" type="date" value={paidOn} onChange={(e) => change(setPaidOn)(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="lp-month">Month the salary was for</Label>
            <select id="lp-month" className={selectClass} value={month} onChange={(e) => change(setMonth)(e.target.value)}>
              <option value="">Select month</option>
              {MONTHS.map((name, i) => <option key={name} value={pad(i + 1)}>{name}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <Label htmlFor="lp-year">Year</Label>
            <select id="lp-year" className={selectClass} value={year} onChange={(e) => change(setYear)(e.target.value)}>
              {Array.from({ length: lastYear - FIRST_YEAR + 1 }, (_, i) => String(lastYear - i)).map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
        </div>
        {error && <p className="text-sm text-red-700 dark:text-red-400" role="alert">{error}</p>}
        <Button type="submit" size="lg" className="w-full bg-blue-700 text-white hover:bg-blue-800">
          Calculate interest and damages
        </Button>
      </form>

      {result && (
        <div className="mt-6 space-y-4" aria-live="polite" data-testid="late-payment-result">
          <div>
            <p className="text-sm text-gray-600 dark:text-gray-400">
              {result.daysLate.toLocaleString('en-IN')} days late (due {formatReviewDate(result.dueDate)})
            </p>
            <p className="text-3xl font-bold text-gray-900 dark:text-white">{formatPrice(result.total)}</p>
            <p className="text-sm text-gray-600 dark:text-gray-400">on top of the {schemeName(result.scheme)} amount itself</p>
          </div>
          <dl className="divide-y divide-gray-200 text-sm dark:divide-gray-700">
            <div className="flex justify-between gap-4 py-2">
              <dt>Interest at 12% a year</dt>
              <dd className="font-semibold">{formatPrice(result.interest)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2">
              <dt>Damages at {result.damagesRate}</dt>
              <dd className="font-semibold">{formatPrice(result.damages)}</dd>
            </div>
          </dl>
          <p className="text-sm text-gray-600 dark:text-gray-400">
            Damages are charged only after a notice and a hearing. We count part months by the day; the
            {result.scheme === 'pf' ? ' EPFO' : ' ESIC'} office may count them differently, so treat this as an estimate.
            {result.usesOldScale &&
              ` This payment fell due before ${formatReviewDate(CURRENT_DAMAGES_FROM[result.scheme])}, so we used the older yearly scale. Check the final figure with the ${result.scheme === 'pf' ? 'EPFO' : 'ESIC'} office.`}
          </p>
          <NextAssessment main={ASSESSMENT_TYPES.STATUTORY_HEALTH} placement="late_payment" />
        </div>
      )}
    </div>
  )
}
