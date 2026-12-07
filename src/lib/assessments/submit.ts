import type { AssessmentType } from '@/lib/constants/assessment-types'
import { getLocalStorageKey } from '@/lib/constants/assessment-types'
import { getAcquisition } from '@/lib/analytics/entry-source'
import { partnerSubmitFields } from '@/lib/partner/partner-store'
import type { ContactDetails } from '@/lib/assessments/contact-details'
// Type-only: the consent module is server-side (imports NextResponse).
import type { ConsentPayload } from '@/lib/consent/assessment-consent'

export const SUBMIT_ERROR_COPY =
  "We couldn't save your results. Your answers are safe — please try again."

export type SubmitResult =
  | { ok: true; assessmentId: string; preparerId?: string; assessmentData?: unknown }
  | { ok: false; error: string }

export async function submitAssessment(opts: {
  type: AssessmentType
  endpoint: string
  body: Record<string, unknown>
  contact: ContactDetails
  consent: ConsentPayload
  fetchImpl?: typeof fetch
}): Promise<SubmitResult> {
  const { endpoint, body, contact, consent } = opts
  const doFetch = opts.fetchImpl ?? fetch
  try {
    const res = await doFetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...body,
        ...partnerSubmitFields({ name: contact.fullName, email: contact.email, phone: contact.phone }),
        consent,
        acquisition: getAcquisition(),
      }),
    })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) {
      return { ok: false, error: typeof data.error === 'string' ? data.error : `HTTP ${res.status}` }
    }
    const id = data.assessmentId ?? data.id
    if (typeof id !== 'string' || !id) return { ok: false, error: 'Missing assessment id' }
    return {
      ok: true,
      assessmentId: id,
      preparerId: typeof data.preparerId === 'string' ? data.preparerId : undefined,
      assessmentData: data.assessmentData,
    }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : 'Network error' }
  }
}

export interface AfterSubmitDeps {
  clearDraft: () => void
  redirect: (assessmentId: string) => void
  onPartnerSubmitted: (preparerId: string | undefined) => void
  /** Needed only to persist local_/temp_ results (Ruling R2). */
  storage?: Pick<Storage, 'setItem'>
  /** The submitted body: the default local record. */
  body?: Record<string, unknown>
  /** Optional per-page builder; takes precedence over `body`, but not over server `assessmentData`. */
  localRecord?: (assessmentId: string) => unknown
}

/**
 * Returns the error copy to show, or null on success. Never clears the draft on
 * failure, nor for a local_/temp_ id (the server did not save the row: the
 * results page asks the user to go back and submit again, so the draft must survive).
 */
export function afterSubmit(result: SubmitResult, deps: AfterSubmitDeps): string | null {
  if (!result.ok) return SUBMIT_ERROR_COPY
  const id = result.assessmentId
  const unsaved = /^(local|temp)_/.test(id)
  deps.onPartnerSubmitted(result.preparerId)
  if (unsaved && deps.storage) {
    const record = result.assessmentData ?? deps.localRecord?.(id) ?? deps.body
    if (record !== undefined) {
      try {
        deps.storage.setItem(getLocalStorageKey(id), JSON.stringify(record))
      } catch {
        // quota / private mode: results page will show its own fallback
      }
    }
  }
  if (!unsaved) deps.clearDraft()
  deps.redirect(id)
  return null
}
