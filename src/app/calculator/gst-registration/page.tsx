'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { CheckCircle, XCircle } from 'lucide-react'
import { AssessmentHeader } from '@/components/assessment/assessment-header'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { INDIAN_STATES, formatPrice } from '@/lib/constants/india'
import { trackEvent } from '@/lib/analytics/tracking'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'
import {
  COMPULSORY_TRIGGERS,
  checkRegistration,
  type CompulsoryTrigger,
  type RegistrationResult,
  type SupplyType,
} from '@/lib/calculators/gst'

const LAKH = 100_000

function Row({ ok, label, detail }: { ok: boolean; label: string; detail: string }) {
  return (
    <li className="flex gap-3 py-3">
      {ok ? <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-green-700" aria-hidden /> : <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-gray-400" aria-hidden />}
      <div>
        <p className="font-medium text-gray-900 dark:text-gray-100">{label}</p>
        <p className="text-sm text-gray-600 dark:text-gray-400">{detail}</p>
      </div>
    </li>
  )
}

export default function GstRegistrationCheckerPage() {
  const [state, setState] = useState('')
  const [supplyType, setSupplyType] = useState<SupplyType>('goods')
  const [turnoverLakh, setTurnoverLakh] = useState('')
  const [triggers, setTriggers] = useState<CompulsoryTrigger[]>([])
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<RegistrationResult | null>(null)

  const toggleTrigger = (id: CompulsoryTrigger) =>
    setTriggers((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]))

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const lakh = parseFloat(turnoverLakh)
    if (!state || !Number.isFinite(lakh) || lakh < 0) {
      setError('Select your state and enter your turnover in lakh.')
      return
    }
    setError(null)
    const r = checkRegistration({ state, supplyType, turnover: lakh * LAKH, triggers })
    setResult(r)
    trackEvent(ANALYTICS_EVENTS.CALCULATOR_COMPLETED, {
      calculator_type: 'gst_registration',
      supply_type: supplyType,
      registration_required: r.registrationRequired,
      composition_eligible: r.composition.eligible,
      triggers_count: triggers.length,
    })
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50 dark:from-gray-950 dark:to-gray-900">
      <AssessmentHeader title="ComplianceCheck" subtitle="GST Registration Checker" badgeText="FREE Tool" badgeVariant="free" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-3 text-3xl font-bold text-gray-900 dark:text-white">GST Registration &amp; Composition Checker</h1>
        <p className="mb-6 text-gray-600 dark:text-gray-300">
          Find your GST registration threshold, whether you qualify for the composition scheme, and whether e-invoicing and the GSTR-9 annual return apply to you.
        </p>

        <Card>
          <CardContent className="pt-6">
            <form onSubmit={onSubmit} className="space-y-5" noValidate>
              <div className="space-y-2">
                <Label htmlFor="reg-state">State of your principal place of business</Label>
                <select id="reg-state" value={state} onChange={(e) => setState(e.target.value)}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground">
                  <option value="">Select state</option>
                  {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">What do you supply?</legend>
                <div className="grid grid-cols-3 gap-2">
                  {([['goods', 'Only goods'], ['services', 'Only services'], ['mixed', 'Both']] as const).map(([v, l]) => (
                    <button key={v} type="button" aria-pressed={supplyType === v} onClick={() => setSupplyType(v)}
                      className={`rounded-md border px-3 py-2 text-sm font-medium ${supplyType === v ? 'border-teal-700 bg-teal-700 text-white' : 'border-input bg-background text-foreground hover:bg-muted'}`}>
                      {l}
                    </button>
                  ))}
                </div>
              </fieldset>
              <div className="space-y-2">
                <Label htmlFor="reg-turnover">Aggregate turnover this financial year (₹ lakh)</Label>
                <Input id="reg-turnover" type="number" inputMode="decimal" min="0" placeholder="e.g. 35" value={turnoverLakh} onChange={(e) => setTurnoverLakh(e.target.value)} />
                <p className="text-xs text-muted-foreground">All branches on the same PAN, including exempt and inter-state supplies, excluding GST.</p>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Tick any that apply</legend>
                {COMPULSORY_TRIGGERS.map((t) => (
                  <label key={t.id} className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={triggers.includes(t.id)} onChange={() => toggleTrigger(t.id)} />
                    <span>{t.label}</span>
                  </label>
                ))}
              </fieldset>
              {error && <p className="text-sm text-red-600" role="alert">{error}</p>}
              <Button type="submit" className="w-full bg-teal-700 hover:bg-teal-800">Check</Button>
            </form>
          </CardContent>
        </Card>

        {result && (
          <Card className="mt-6" aria-live="polite">
            <CardHeader>
              <CardTitle>{result.registrationRequired ? 'You need GST registration' : 'GST registration is not mandatory yet'}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="divide-y divide-border">
                <Row ok={result.registrationRequired} label={`Registration threshold in ${state}: ${formatPrice(result.threshold / LAKH)} lakh`}
                  detail={result.reason === 'turnover'
                    ? 'Your turnover is above the threshold. Apply in REG-01 within 30 days of crossing it.'
                    : result.reason === 'compulsory'
                      ? 'You must register whatever your turnover, because of what you ticked (Section 24).'
                      : 'Keep tracking turnover every month; register within 30 days of crossing the limit.'} />
                <Row ok={result.composition.eligible} label={`Composition scheme (limit ${formatPrice(result.composition.limit / LAKH)} lakh)`} detail={result.composition.reason} />
                <Row ok={result.eInvoiceMandatory} label="E-invoicing" detail={result.eInvoiceMandatory
                  ? `Mandatory: generate an IRN for every B2B invoice.${result.eInvoiceThirtyDayLimit ? ' Invoices must reach the IRP within 30 days.' : ''}`
                  : 'Not mandatory at this turnover (applies above ₹5 crore in any year since 2017-18).'} />
                <Row ok={result.gstr9Required} label="GSTR-9 annual return" detail={result.gstr9Required
                  ? `Mandatory, due 31 December.${result.gstr9cRequired ? ' GSTR-9C reconciliation is also required.' : ''}`
                  : 'Optional at this turnover (up to ₹2 crore).'} />
              </ul>
              <p className="mt-4 text-xs text-muted-foreground">Based on thresholds under Sections 10, 22 and 24 of the CGST Act and CBIC notifications. Confirm with your CA before acting.</p>
            </CardContent>
          </Card>
        )}

        <div className="mt-8">
          <AssessmentCTA assessment={ASSESSMENT_TYPES.GST_COMPLIANCE} variant="inline" postSlug="calculator-gst-registration" />
        </div>
      </div>
    </div>
  )
}
