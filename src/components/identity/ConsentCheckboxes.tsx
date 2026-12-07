'use client'

import { Checkbox } from '@/components/ui/checkbox'
import Link from 'next/link'
import { Label } from '@/components/ui/label'
import { ASSESSMENT_CONSENT } from '@/lib/constants/consent'

interface ConsentCheckboxesProps {
  showMarketing: boolean
  showDeadlineReminders: boolean
  marketingChecked: boolean
  deadlineRemindersChecked: boolean
  onMarketingChange: (v: boolean) => void
  onDeadlineRemindersChange: (v: boolean) => void
}

export function ConsentCheckboxes({
  showMarketing,
  showDeadlineReminders,
  marketingChecked,
  deadlineRemindersChecked,
  onMarketingChange,
  onDeadlineRemindersChange,
}: ConsentCheckboxesProps) {
  if (!showMarketing && !showDeadlineReminders) return null

  return (
    <div className="space-y-2.5 py-1">
      {showDeadlineReminders && (
        <div className="flex items-start gap-2.5">
          <Checkbox
            id="consent-reminders"
            checked={deadlineRemindersChecked}
            onCheckedChange={(v) => onDeadlineRemindersChange(v === true)}
            aria-label="Send me compliance deadline reminders"
          />
          <Label htmlFor="consent-reminders" className="text-sm font-normal leading-snug cursor-pointer">
            Send me compliance deadline reminders
            <span className="block text-xs text-muted-foreground">Functional — only deadlines relevant to your business</span>
          </Label>
        </div>
      )}

      {showMarketing && (
        <div className="flex items-start gap-2.5">
          <Checkbox
            id="consent-marketing"
            checked={marketingChecked}
            onCheckedChange={(v) => onMarketingChange(v === true)}
            aria-label="Send me product updates"
          />
          <Label htmlFor="consent-marketing" className="text-sm font-normal leading-snug cursor-pointer">
            Send me product updates
            <span className="block text-xs text-muted-foreground">Occasional — new features and compliance news</span>
          </Label>
        </div>
      )}
    </div>
  )
}

export interface ConsentFieldsValue {
  required: boolean
  deadlineReminders: boolean
  marketing: boolean
}

// Splits the required label so "Terms" and "Privacy Policy" become links while
// the visible text stays exactly ASSESSMENT_CONSENT.requiredLabel.
const [LABEL_BEFORE, LABEL_REST] = ASSESSMENT_CONSENT.requiredLabel.split('Terms')
const [LABEL_MID, LABEL_AFTER] = LABEL_REST.split('Privacy Policy')

export function ConsentFields({
  value,
  onChange,
  error,
}: {
  value: ConsentFieldsValue
  onChange: (v: ConsentFieldsValue) => void
  error?: string
}) {
  return (
    <div className="space-y-2.5">
      <div className="flex items-start gap-2.5">
        <Checkbox
          id="consent-required"
          checked={value.required}
          onCheckedChange={(v) => onChange({ ...value, required: v === true })}
          aria-label={ASSESSMENT_CONSENT.requiredLabel}
          aria-invalid={!!error}
          aria-describedby={error ? 'consent-required-error' : undefined}
        />
        <Label htmlFor="consent-required" className="text-sm font-normal leading-snug cursor-pointer">
          {LABEL_BEFORE}
          <Link href="/terms" target="_blank" rel="noopener noreferrer" className="underline text-green-700" onClick={(e) => e.stopPropagation()}>
            Terms
          </Link>
          {LABEL_MID}
          <Link href="/privacy" target="_blank" rel="noopener noreferrer" className="underline text-green-700" onClick={(e) => e.stopPropagation()}>
            Privacy Policy
          </Link>
          {LABEL_AFTER}
        </Label>
      </div>
      {error && (
        <p id="consent-required-error" role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <ConsentCheckboxes
        showMarketing
        showDeadlineReminders
        marketingChecked={value.marketing}
        deadlineRemindersChecked={value.deadlineReminders}
        onMarketingChange={(v) => onChange({ ...value, marketing: v })}
        onDeadlineRemindersChange={(v) => onChange({ ...value, deadlineReminders: v })}
      />
    </div>
  )
}
