'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConsentFields, type ConsentFieldsValue } from '@/components/identity/ConsentCheckboxes'
import { analytics } from '@/lib/analytics'
import { watchContactStepExit } from '@/lib/analytics/contact-step-exit'
import type { AssessmentType } from '@/lib/constants/assessment-types'
import type { ConsentPayload } from '@/lib/consent/assessment-consent'
import { requestNewsletterSignup } from '@/lib/newsletter/client'
import {
  contactLabels,
  contactStepPromise,
  countFilledContactFields,
  normalizeContact,
  toConsentPayload,
  validateContactDetails,
  type ContactDetails,
  type ContactErrors,
} from '@/lib/assessments/contact-details'
import { usePartnerMode } from '@/lib/partner/partner-store'

interface ContactDetailsStepProps {
  assessmentType: AssessmentType
  questionsAnswered: number
  initial?: Partial<ContactDetails>
  submitting: boolean
  submitError?: string | null
  onSubmit: (contact: ContactDetails, consent: ConsentPayload) => void
}

export function ContactDetailsStep({
  assessmentType,
  questionsAnswered,
  initial,
  submitting,
  submitError,
  onSubmit,
}: ContactDetailsStepProps) {
  const isPartner = usePartnerMode()
  const labels = contactLabels(isPartner)
  const [contact, setContact] = useState<ContactDetails>({
    fullName: initial?.fullName ?? '',
    email: initial?.email ?? '',
    phone: initial?.phone ?? '',
    companyName: initial?.companyName ?? '',
  })
  const [consent, setConsent] = useState<ConsentFieldsValue>({
    required: false,
    deadlineReminders: false,
    marketing: false,
  })
  const [errors, setErrors] = useState<ContactErrors>({})

  const eventProps = { assessment_type: assessmentType, is_partner: isPartner, questions_answered: questionsAnswered }
  const propsRef = useRef(eventProps)
  propsRef.current = eventProps
  // Read when the visitor leaves, so they must be current without re-binding the watcher
  const progressRef = useRef({ fields_filled: 0, consent_ticked: false })
  progressRef.current = { fields_filled: countFilledContactFields(contact), consent_ticked: consent.required }
  const promise = contactStepPromise(assessmentType)
  const exitRef = useRef<ReturnType<typeof watchContactStepExit> | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  useEffect(() => {
    analytics.contactStepViewed(propsRef.current)
    const watch = watchContactStepExit((exit) =>
      analytics.contactStepAbandoned({ ...propsRef.current, ...progressRef.current, exit })
    )
    exitRef.current = watch
    return watch.stop
  }, [])

  const set = (key: keyof ContactDetails) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setContact((c) => ({ ...c, [key]: e.target.value }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs = validateContactDetails(contact, { isPartner, consentGiven: consent.required })
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      analytics.contactStepBlocked({ ...propsRef.current, invalid_fields: Object.keys(errs) })
      const first = (['fullName', 'email', 'phone', 'companyName'] as const).find((k) => errs[k])
      const target = first
        ? document.getElementById(`contact-${first}`)
        : errs.consent
          ? document.getElementById('consent-required')
          : null
      target?.focus()
      return
    }
    const payload = toConsentPayload(consent)
    if (!payload) return
    exitRef.current?.submitted()
    analytics.contactStepSubmitted(propsRef.current)
    const normalized = normalizeContact(contact)
    // The marketing box is the newsletter opt-in (double opt-in by email).
    if (consent.marketing) void requestNewsletterSignup(normalized.email, 'contact_step')
    onSubmit(normalized, payload)
  }

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Your results are ready</h2>
        <p className="text-gray-600 mt-1">Where should we save your report?</p>
      </div>

      <ul className="space-y-1.5 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-gray-700" aria-label="What you get">
        <li className="flex gap-2">
          <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-green-700" aria-hidden="true" />
          <span>{promise.free}</span>
        </li>
        {promise.paid && (
          <li className="flex gap-2">
            <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-gray-400" aria-hidden="true" />
            <span>{promise.paid}</span>
          </li>
        )}
        <li className="flex gap-2">
          <CheckCircle className="w-4 h-4 mt-0.5 shrink-0 text-gray-400" aria-hidden="true" />
          <span>{promise.consent}</span>
        </li>
      </ul>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="contact-fullName">{labels.fullName} *</Label>
          <Input id="contact-fullName" aria-invalid={!!errors.fullName} aria-describedby={errors.fullName ? 'contact-fullName-error' : undefined} value={contact.fullName} onChange={set('fullName')} autoComplete="name" placeholder="John Doe" />
          {errors.fullName && <p id="contact-fullName-error" role="alert" className="text-sm text-red-600">{errors.fullName}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact-email">{labels.email} *</Label>
          <Input id="contact-email" aria-invalid={!!errors.email} aria-describedby={errors.email ? 'contact-email-error' : undefined} type="email" value={contact.email} onChange={set('email')} autoComplete="email" placeholder="john@company.com" />
          {errors.email && <p id="contact-email-error" role="alert" className="text-sm text-red-600">{errors.email}</p>}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="contact-phone">{labels.phone} *</Label>
          <div className="flex">
            <span className="inline-flex items-center px-3 text-gray-600 bg-gray-50 border border-r-0 rounded-l-md text-sm">+91</span>
            <Input
              id="contact-phone"
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? 'contact-phone-error' : undefined}
              inputMode="tel"
              value={contact.phone}
              onChange={set('phone')}
              autoComplete="tel-national"
              placeholder="9876543210"
              className="rounded-l-none"
            />
          </div>
          {errors.phone && <p id="contact-phone-error" role="alert" className="text-sm text-red-600">{errors.phone}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact-companyName">{labels.companyName} *</Label>
          <Input id="contact-companyName" aria-invalid={!!errors.companyName} aria-describedby={errors.companyName ? 'contact-companyName-error' : undefined} value={contact.companyName} onChange={set('companyName')} autoComplete="organization" placeholder="Acme Pvt Ltd" />
          {errors.companyName && <p id="contact-companyName-error" role="alert" className="text-sm text-red-600">{errors.companyName}</p>}
        </div>
      </div>

      <ConsentFields value={consent} onChange={setConsent} error={errors.consent} />

      {errors.partner && <p role="alert" className="text-sm text-red-600">{errors.partner}</p>}
      {submitError && <p role="alert" className="text-sm text-red-600">{submitError}</p>}

      <Button type="submit" disabled={submitting} className="w-full bg-green-700 hover:bg-green-800 text-white">
        {submitting ? (
          'Please wait...'
        ) : (
          <>
            See my results <ArrowRight className="w-4 h-4 ml-2" />
          </>
        )}
      </Button>
    </form>
  )
}
