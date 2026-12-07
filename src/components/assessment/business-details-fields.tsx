'use client'

import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { INDIAN_STATES, EMPLOYEE_COUNT_OPTIONS, INDUSTRY_OPTIONS } from '@/lib/constants/india'
import { usePartnerMode } from '@/lib/partner/partner-store'

export interface BusinessDetailsValue {
  state: string
  employeeCount: string
  industry: string
}

export function BusinessDetailsFields({
  value,
  onChange,
  errors,
}: {
  value: BusinessDetailsValue
  onChange: (v: BusinessDetailsValue) => void
  errors?: Partial<Record<keyof BusinessDetailsValue, string>>
}) {
  const isPartner = usePartnerMode()
  const prefix = isPartner ? 'Client ' : ''
  return (
    <div className="space-y-4">
      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="business-state">{prefix}State *</Label>
          <Select value={value.state || undefined} onValueChange={(v) => onChange({ ...value, state: v })}>
            <SelectTrigger id="business-state" aria-invalid={!!errors?.state} aria-describedby={errors?.state ? 'business-state-error' : undefined}>
              <SelectValue placeholder="Select state" />
            </SelectTrigger>
            <SelectContent>
              {INDIAN_STATES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors?.state && <p id="business-state-error" role="alert" className="text-sm text-red-600">{errors.state}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="business-employeeCount">{prefix}Employee Count *</Label>
          <Select value={value.employeeCount || undefined} onValueChange={(v) => onChange({ ...value, employeeCount: v })}>
            <SelectTrigger id="business-employeeCount" aria-invalid={!!errors?.employeeCount} aria-describedby={errors?.employeeCount ? 'business-employeeCount-error' : undefined}>
              <SelectValue placeholder="Select range" />
            </SelectTrigger>
            <SelectContent>
              {EMPLOYEE_COUNT_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors?.employeeCount && <p id="business-employeeCount-error" role="alert" className="text-sm text-red-600">{errors.employeeCount}</p>}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="business-industry">{prefix}Industry *</Label>
        <Select value={value.industry || undefined} onValueChange={(v) => onChange({ ...value, industry: v })}>
          <SelectTrigger id="business-industry" aria-invalid={!!errors?.industry} aria-describedby={errors?.industry ? 'business-industry-error' : undefined}>
            <SelectValue placeholder="Select industry" />
          </SelectTrigger>
          <SelectContent>
            {INDUSTRY_OPTIONS.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors?.industry && <p id="business-industry-error" role="alert" className="text-sm text-red-600">{errors.industry}</p>}
      </div>
    </div>
  )
}
