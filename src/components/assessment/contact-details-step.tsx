'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ConsentFields, type ConsentFieldsValue } from '@/components/identity/ConsentCheckboxes'
import { analytics } from '@/lib/analytics'
import type { AssessmentType } from '@/lib/constants/assessment-types'
import type { ConsentPayload } from '@/lib/consent/assessment-consent'
import {
  contactLabels,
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
  const submittedRef = useRef(false)

  useEffect(() => {
    analytics.contactStepViewed(propsRef.current)
    const onPageHide = () => {
      if (!submittedRef.current) analytics.contactStepAbandoned(propsRef.current)
    }
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [])

  const set = (key: keyof ContactDetails) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setContact((c) => ({ ...c, [key]: e.target.value }))

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const errs = validateContactDetails(contact, { isPartner, consentGiven: consent.required })
    setErrors(errs)
    if (Object.keys(errs).length > 0) return
    const payload = toConsentPayload(consent)
    if (!payload) return
    submittedRef.current = true
    analytics.contactStepSubmitted(propsRef.current)
    onSubmit(normalizeContact(contact), payload)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" noValidate>
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Your results are ready</h2>
        <p className="text-gray-600 mt-1">Where should we save your report?</p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="contact-fullName">{labels.fullName} *</Label>
          <Input id="contact-fullName" value={contact.fullName} onChange={set('fullName')} autoComplete="name" placeholder="John Doe" />
          {errors.fullName && <p className="text-sm text-red-600">{errors.fullName}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact-email">{labels.email} *</Label>
          <Input id="contact-email" type="email" value={contact.email} onChange={set('email')} autoComplete="email" placeholder="john@company.com" />
          {errors.email && <p className="text-sm text-red-600">{errors.email}</p>}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="contact-phone">{labels.phone} *</Label>
          <div className="flex">
            <span className="inline-flex items-center px-3 text-gray-600 bg-gray-50 border border-r-0 rounded-l-md text-sm">+91</span>
            <Input
              id="contact-phone"
              value={contact.phone}
              onChange={set('phone')}
              autoComplete="tel-national"
              placeholder="9876543210"
              className="rounded-l-none"
              maxLength={10}
            />
          </div>
          {errors.phone && <p className="text-sm text-red-600">{errors.phone}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="contact-companyName">{labels.companyName} *</Label>
          <Input id="contact-companyName" value={contact.companyName} onChange={set('companyName')} autoComplete="organization" placeholder="Acme Pvt Ltd" />
          {errors.companyName && <p className="text-sm text-red-600">{errors.companyName}</p>}
        </div>
      </div>

      <ConsentFields value={consent} onChange={setConsent} error={errors.consent} />

      {errors.partner && <p className="text-sm text-red-600">{errors.partner}</p>}
      {submitError && <p className="text-sm text-red-600">{submitError}</p>}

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
