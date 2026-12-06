import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { recordConsent } from '@/lib/persistence/identity'

export type ConsentPayload = {
  version: string
  required: true
  deadlineReminders: boolean
  marketing: boolean
}

/** Reads `body.consent`. Null unless the required box was ticked and a version is present. */
export function parseConsentPayload(body: unknown): ConsentPayload | null {
  if (!body || typeof body !== 'object') return null
  const consent = (body as { consent?: unknown }).consent
  if (!consent || typeof consent !== 'object') return null
  const c = consent as Record<string, unknown>
  if (c.required !== true) return null
  if (typeof c.version !== 'string' || c.version.length === 0) return null
  return {
    version: c.version,
    required: true,
    deadlineReminders: c.deadlineReminders === true,
    marketing: c.marketing === true,
  }
}

/** Writes one consent-ledger row per purpose. Never throws. */
export async function recordAssessmentConsent(
  db: SupabaseClient,
  input: { email: string | null | undefined; consent: ConsentPayload; source: string; ip?: string | null },
  route: string
): Promise<void> {
  try {
    const purposes: Array<'terms' | 'privacy_policy' | 'report_delivery' | 'deadline_reminders' | 'marketing'> = [
      'terms',
      'privacy_policy',
      'report_delivery',
    ]
    if (input.consent.deadlineReminders) purposes.push('deadline_reminders')
    if (input.consent.marketing) purposes.push('marketing')
    for (const purpose of purposes) {
      await recordConsent(
        db,
        { email: input.email, purpose, policyVersion: input.consent.version, source: input.source, ip: input.ip },
        route
      )
    }
  } catch {
    // recordConsent already reports its own errors; consent logging must never fail a submit
  }
}

export function consentRequiredResponse(): NextResponse {
  return NextResponse.json({ success: false, error: 'consent_required' }, { status: 400 })
}
