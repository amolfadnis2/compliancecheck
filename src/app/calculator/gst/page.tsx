'use client'

import { useMemo, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { AssessmentHeader } from '@/components/assessment/assessment-header'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { trackEvent } from '@/lib/analytics/tracking'
import { ANALYTICS_EVENTS } from '@/lib/analytics/events'
import {
  GST_RATES,
  GST_RATE_LABELS,
  calculateGst,
  type AmountMode,
  type GstRate,
  type SupplyPlace,
} from '@/lib/calculators/gst'

const money = (n: number) => formatPrice(n, true)

function Toggle<T extends string>({ value, options, onChange, label }: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label={label}>
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={value === o.value}
            onClick={() => onChange(o.value)}
            className={`rounded-md border px-3 py-2 text-sm font-medium ${
              value === o.value ? 'border-teal-700 bg-teal-700 text-white' : 'border-input bg-background text-foreground hover:bg-muted'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export default function GstCalculatorPage() {
  const [amount, setAmount] = useState('10000')
  const [rate, setRate] = useState<GstRate>(18)
  const [mode, setMode] = useState<AmountMode>('exclusive')
  const [supply, setSupply] = useState<SupplyPlace>('intra')
  const tracked = useRef(false)

  const result = useMemo(() => {
    const n = parseFloat(amount)
    if (!Number.isFinite(n) || n <= 0) return null
    return calculateGst({ amount: n, rate, mode, supply })
  }, [amount, rate, mode, supply])

  const trackOnce = () => {
    if (tracked.current || !result) return
    tracked.current = true
    trackEvent(ANALYTICS_EVENTS.CALCULATOR_COMPLETED, { calculator_type: 'gst_rate', rate, mode, supply })
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50 dark:from-gray-950 dark:to-gray-900">
      <AssessmentHeader title="ComplianceCheck" subtitle="GST Calculator" badgeText="FREE Tool" badgeVariant="free" />
      <div className="mx-auto max-w-2xl px-4 py-8">
        <h1 className="mb-3 text-3xl font-bold text-gray-900 dark:text-white">GST Calculator (GST 2.0 Rates)</h1>
        <p className="mb-6 text-gray-600 dark:text-gray-300">
          Add GST to a price or take it out of an inclusive price, with the CGST + SGST split for sales within your state or IGST for sales to another state.
        </p>

        <Card>
          <CardContent className="space-y-5 pt-6" onBlur={trackOnce}>
            <div className="space-y-2">
              <Label htmlFor="gst-amount">Amount (₹)</Label>
              <Input id="gst-amount" type="number" inputMode="decimal" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gst-rate">GST rate</Label>
              <select
                id="gst-rate"
                value={rate}
                onChange={(e) => setRate(Number(e.target.value) as GstRate)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              >
                {GST_RATES.map((r) => <option key={r} value={r}>{GST_RATE_LABELS[r]}</option>)}
              </select>
            </div>
            <Toggle label="The amount is" value={mode} onChange={setMode}
              options={[{ value: 'exclusive', label: 'Before GST (add GST)' }, { value: 'inclusive', label: 'Including GST (remove GST)' }]} />
            <Toggle label="Sale is" value={supply} onChange={setSupply}
              options={[{ value: 'intra', label: 'Within the state' }, { value: 'inter', label: 'To another state' }]} />
          </CardContent>
        </Card>

        {result && (
          <Card className="mt-6" aria-live="polite">
            <CardHeader><CardTitle>Result</CardTitle></CardHeader>
            <CardContent>
              <dl className="divide-y divide-border text-sm">
                <div className="flex justify-between py-2"><dt>Taxable value</dt><dd className="font-medium">{money(result.taxableValue)}</dd></div>
                {supply === 'intra' ? (
                  <>
                    <div className="flex justify-between py-2"><dt>CGST ({rate / 2}%)</dt><dd className="font-medium">{money(result.cgst)}</dd></div>
                    <div className="flex justify-between py-2"><dt>SGST / UTGST ({rate / 2}%)</dt><dd className="font-medium">{money(result.sgst)}</dd></div>
                  </>
                ) : (
                  <div className="flex justify-between py-2"><dt>IGST ({rate}%)</dt><dd className="font-medium">{money(result.igst)}</dd></div>
                )}
                <div className="flex justify-between py-2"><dt>Total GST</dt><dd className="font-medium">{money(result.totalTax)}</dd></div>
                <div className="flex justify-between py-2 text-base"><dt className="font-semibold">Invoice total</dt><dd className="font-bold">{money(result.grossAmount)}</dd></div>
              </dl>
            </CardContent>
          </Card>
        )}

        <div className="mt-8">
          <AssessmentCTA assessment={ASSESSMENT_TYPES.GST_COMPLIANCE} variant="inline" postSlug="calculator-gst" />
        </div>
      </div>
    </div>
  )
}
