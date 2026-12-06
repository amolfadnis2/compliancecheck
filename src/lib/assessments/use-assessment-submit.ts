'use client'

import { useCallback, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AssessmentType } from '@/lib/constants/assessment-types'
import type { ContactDetails } from '@/lib/assessments/contact-details'
import type { ConsentPayload } from '@/lib/consent/assessment-consent'
import { onPartnerSubmitted } from '@/lib/partner/partner-store'
import { afterSubmit, submitAssessment } from '@/lib/assessments/submit'

/**
 * `clearDraft` is the page's draft clear() (from useAssessmentDraft).
 * `localRecord` builds the localStorage record for local_/temp_ ids when the
 * server sends no `assessmentData` (default: the submitted body).
 */
export function useAssessmentSubmit(
  type: AssessmentType,
  endpoint: string,
  opts?: {
    onSaved?: (id: string) => void
    clearDraft?: () => void
    localRecord?: (id: string) => unknown
  }
) {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const inFlight = useRef(false)

  const submit = useCallback(
    async (body: Record<string, unknown>, contact: ContactDetails, consent: ConsentPayload) => {
      if (inFlight.current) return
      inFlight.current = true
      setSubmitting(true)
      setError(null)
      try {
        const result = await submitAssessment({ type, endpoint, body, contact, consent })
        const err = afterSubmit(result, {
          clearDraft: opts?.clearDraft ?? (() => {}),
          redirect: (id) =>
            opts?.onSaved ? opts.onSaved(id) : router.push(`/results/${id}?type=${type}`),
          onPartnerSubmitted: (preparerId) =>
            onPartnerSubmitted(type, preparerId, {
              name: contact.fullName,
              email: contact.email,
              phone: contact.phone,
            }),
          storage: localStorage,
          body,
          localRecord: opts?.localRecord,
        })
        setError(err)
      } finally {
        inFlight.current = false
        setSubmitting(false)
      }
    },
    [type, endpoint, router, opts]
  )

  return { submit, submitting, error }
}
