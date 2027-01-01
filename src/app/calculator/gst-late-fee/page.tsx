'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AlertTriangle, Plus, Trash2 } from 'lucide-react'
import { AssessmentHeader } from '@/components/assessment/assessment-header'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { trackEvent } from '@/lib/analytics/tracking'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'
import {
  INTEREST_RATE_PERCENT,
  RETURN_TYPES,
  summariseExposure,
  type ExposureSummary,
  type LateReturnInput,
  type ReturnType,
} from '@/lib/calculators/gst'

const LAKH = 100_000

interface ReturnRow {
  key: number
  returnType: ReturnType
  dueDate: string
  filingDate: string
  nilReturn: boolean
  cashTax: string
}

const formatDate = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const todayIso = () => new Date().toISOString().slice(0, 10)
const newRow = (key: number): ReturnRow => ({ key, returnType: 'GSTR-3B', dueDate: '', filingDate: todayIso(), nilReturn: false, cashTax: '' })

export default function GstLateFeeCalculatorPage() {
  const [rows, setRows] = useState<ReturnRow[]>([newRow(1)])
  const [turnoverLakh, setTurnoverLakh] = useState('')
  const [showWaiver, setShowWaiver] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<ExposureSummary | null>(null)

  const update = (key: number, patch: Partial<ReturnRow>) =>
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)))

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const turnover = parseFloat(turnoverLakh)
    if (!Number.isFinite(turnover) || turnover < 0 || rows.some((r) => !r.dueDate || !r.filingDate)) {
      setError('Enter your previous-year turnover and a due date and filing date for every return.')
      return
    }
    if (rows.some((r) => r.filingDate < r.dueDate)) {
      setError('A filing date is before its due date: that return is not late.')
    } else {
      setError(null)
    }
    const inputs: LateReturnInput[] = rows.map((r) => ({
      returnType: r.returnType,
      dueDate: r.dueDate,
      filingDate: r.filingDate,
      nilReturn: r.nilReturn,
      priorYearTurnover: turnover * LAKH,
      cashTaxPaidLate: r.nilReturn ? 0 : parseFloat(r.cashTax) || 0,
    }))
    const s = summariseExposure(inputs, todayIso())
    setSummary(s)
    trackEvent(ANALYTICS_EVENTS.CALCULATOR_COMPLETED, {
      calculator_type: 'gst_late_fee',
      returns_count: rows.length,
      time_barred_count: s.timeBarredCount,
      has_interest: s.totalInterest > 0,
    })
  }

  const waiverSaving = summary
    ? summary.returns.reduce((sum, r) => sum + (r.lateFeeReliefApplies ? r.lateFee : 0), 0)
    : 0

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50 dark:from-gray-950 dark:to-gray-900">
      <AssessmentHeader title="ComplianceCheck" subtitle="GST Late Fee Calculator" badgeText="FREE Tool" badgeVariant="free" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-3 text-3xl font-bold text-gray-900 dark:text-white">GST Late Fee &amp; Interest Calculator</h1>
        <p className="mb-6 text-gray-600 dark:text-gray-300">
          Work out the late fee (Section 47) and {INTEREST_RATE_PERCENT}% interest (Section 50) on one or more late GST returns, and see the last day each return can still be filed.
        </p>

        <form onSubmit={onSubmit} noValidate>
          <Card>
            <CardContent className="space-y-6 pt-6">
              <div className="space-y-2">
                <Label htmlFor="lf-turnover">Previous-year aggregate turnover (₹ lakh)</Label>
                <Input id="lf-turnover" type="number" inputMode="decimal" min="0" placeholder="e.g. 120" value={turnoverLakh} onChange={(e) => setTurnoverLakh(e.target.value)} />
                <p className="text-xs text-muted-foreground">Sets the late-fee cap. For GSTR-9 it is used as your turnover in the state.</p>
              </div>

              {rows.map((r, i) => (
                <fieldset key={r.key} className="space-y-3 rounded-lg border border-border p-4">
                  <legend className="px-1 text-sm font-semibold">Return {i + 1}</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <Label htmlFor={`rt-${r.key}`}>Return</Label>
                      <select id={`rt-${r.key}`} value={r.returnType} onChange={(e) => update(r.key, { returnType: e.target.value as ReturnType })}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground">
                        {RETURN_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`tax-${r.key}`}>Tax paid in cash late (₹)</Label>
                      <Input id={`tax-${r.key}`} type="number" min="0" inputMode="decimal" disabled={r.nilReturn} value={r.cashTax} onChange={(e) => update(r.key, { cashTax: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`due-${r.key}`}>Due date</Label>
                      <Input id={`due-${r.key}`} type="date" value={r.dueDate} onChange={(e) => update(r.key, { dueDate: e.target.value })} />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`filed-${r.key}`}>Filing / payment date</Label>
                      <Input id={`filed-${r.key}`} type="date" value={r.filingDate} onChange={(e) => update(r.key, { filingDate: e.target.value })} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={r.nilReturn} onChange={(e) => update(r.key, { nilReturn: e.target.checked })} />
                      Nil return
                    </label>
                    {rows.length > 1 && (
                      <button type="button" onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}
                        className="inline-flex items-center gap-1 text-sm text-red-700 hover:underline">
                        <Trash2 className="h-4 w-4" aria-hidden /> Remove
                      </button>
                    )}
                  </div>
                </fieldset>
              ))}

              <Button type="button" variant="outline" onClick={() => setRows((prev) => [...prev, newRow(Math.max(...prev.map((x) => x.key)) + 1)])}>
                <Plus className="mr-1 h-4 w-4" aria-hidden /> Add another return
              </Button>

              <label className="flex items-start gap-2 text-sm text-foreground">
                <input type="checkbox" className="mt-1" checked={showWaiver} onChange={(e) => setShowWaiver(e.target.checked)} />
                <span>Also show the GSTR-3B late-fee relief for returns due <strong>from 1 April 2027</strong> (CGST (Amendment) Act, 2026)</span>
              </label>

              {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
              <Button type="submit" className="w-full bg-teal-700 hover:bg-teal-800">Calculate</Button>
            </CardContent>
          </Card>
        </form>

        {summary && (
          <Card className="mt-6" aria-live="polite">
            <CardHeader><CardTitle>Your exposure: {formatPrice(summary.total)}</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div className="rounded-lg bg-muted p-3"><dt className="text-muted-foreground">Late fee</dt><dd className="text-xl font-bold">{formatPrice(summary.totalLateFee)}</dd></div>
                <div className="rounded-lg bg-muted p-3"><dt className="text-muted-foreground">Interest at {INTEREST_RATE_PERCENT}%</dt><dd className="text-xl font-bold">{formatPrice(summary.totalInterest)}</dd></div>
              </dl>
              <table className="w-full text-left text-sm">
                <thead><tr className="border-b"><th className="py-2">Return</th><th>Days late</th><th>Late fee</th><th>Interest</th></tr></thead>
                <tbody>
                  {summary.returns.map((r, i) => (
                    <tr key={rows[i]?.key ?? i} className="border-b last:border-0">
                      <td className="py-2">{rows[i]?.returnType}<span className="block text-xs text-muted-foreground">file by {formatDate(r.lastFilingDate)}</span></td>
                      <td>{r.daysLate}</td>
                      <td>{formatPrice(r.lateFee)}<span className="block text-xs text-muted-foreground">cap {formatPrice(r.cap)}</span></td>
                      <td>{formatPrice(r.interest)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {summary.timeBarredCount > 0 && (
                <div className="flex gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />
                  <p>{summary.timeBarredCount} return(s) are past the last filing date and can no longer be filed on the portal. Speak to your CA about the tax position.</p>
                </div>
              )}
              {showWaiver && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  {formatPrice(waiverSaving)} of the late fee above is covered by the relief: half under the CGST Act, and the SGST half once your State makes the same change.
                  It applies to GSTR-3B only, for returns due from 1 April 2027, with previous-year turnover up to ₹5 crore, filed by the last day of the due month.
                </p>
              )}
              <p className="text-xs text-muted-foreground">File-by dates: three years from the due date, or for GSTR-1, GSTR-3B and GSTR-4 the shorter limit that starts on 1 April 2027 (CGST (Amendment) Act, 2026). They close earlier if you have filed that year&apos;s annual return. The 31 March 2027 date for older periods is our reading of the Act.</p>
              <p className="text-xs text-muted-foreground">Late fee per Notifications 19/2021, 20/2021, 21/2021 and 07/2023-Central Tax. Interest is simple interest on tax paid in cash. Estimates only; confirm with your CA.</p>
            </CardContent>
          </Card>
        )}

        <div className="mt-8">
          <AssessmentCTA assessment={ASSESSMENT_TYPES.GST_COMPLIANCE} variant="inline" postSlug="calculator-gst-late-fee" />
        </div>
      </div>
    </div>
  )
}
