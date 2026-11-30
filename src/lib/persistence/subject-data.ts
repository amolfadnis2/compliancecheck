/**
 * DPDP data-principal requests (access / erasure) for everything linked to a
 * contact (migration 20261130000400). Used by /api/me/export and
 * /api/me/delete, only for a signed-in user whose email is confirmed.
 * Service role, server-only.
 */

import { createAdminClient } from '@/lib/supabase/admin'
import { normaliseEmail } from './legacy-user'

/** Tables that carry contact_id, and the columns a person gets back. */
const LINKED: Record<string, string> = {
  assessments: 'id, assessment_type, overall_score, category_scores, responses, user_details, created_at, completed_at',
  posh_assessments: 'id, company_name, overall_score, risk_level, compliance_responses, created_at',
  auto_dealer_assessments: 'id, company_name, overall_score, responses, created_at',
  assessment_entitlements: 'assessment_id, assessment_type, status, amount_paise, paid_at, email, phone',
  leads: 'source, purpose, consent_text_version, consent_at, withdrawn_at, created_at',
  suggestions: 'suggestion, category, created_at',
}

export async function collectContactData(email: string | null | undefined): Promise<Record<string, unknown> | null> {
  const e = normaliseEmail(email)
  if (!e) return null
  const db = createAdminClient()
  const { data: contact } = await db.from('contacts').select('*').eq('email', e).maybeSingle()
  if (!contact) return null

  const out: Record<string, unknown> = { contact }
  const results = await Promise.all(
    Object.entries(LINKED).map(async ([table, cols]) => {
      const { data } = await db.from(table).select(cols).eq('contact_id', contact.id)
      return [table, data ?? []] as const
    })
  )
  for (const [table, rows] of results) out[table] = rows
  const { data: consents } = await db.from('consents').select('purpose, policy_version, granted_at, withdrawn_at, source').eq('contact_id', contact.id)
  out.consents = consents ?? []
  const { data: memberships } = await db.from('org_members').select('role, organizations(name, state, size_band, industry)').eq('contact_id', contact.id)
  out.organizations = memberships ?? []
  return out
}

/**
 * Marks the contact for erasure and withdraws every open consent. The data
 * itself is removed by the erasure job (see the deferred list in
 * docs/supabase-migration-drift-2026-11-30.md); paid-invoice records are kept
 * as the law requires.
 */
export async function markContactForDeletion(email: string | null | undefined, at: string): Promise<void> {
  const e = normaliseEmail(email)
  if (!e) return
  const db = createAdminClient()
  const { data: contact } = await db.from('contacts').select('id').eq('email', e).maybeSingle()
  if (!contact) return
  await db.from('contacts').update({ deletion_requested_at: at }).eq('id', contact.id)
  await db.from('consents').update({ withdrawn_at: at }).eq('contact_id', contact.id).is('withdrawn_at', null)
}
