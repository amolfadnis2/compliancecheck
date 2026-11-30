/**
 * Contacts and organizations (migration 20261130000400).
 *
 * Every submit route calls resolveContactAndOrg() and spreads the returned
 * `columns` ({ contact_id, organization_id }) into its insert, exactly like
 * partner.columns. The legacy users / companies writes continue alongside
 * (dual-write) until the deferred contract build.
 *
 * Partner mode: the submitted name / email / phone are the partner's own
 * (CLAUDE.md §11), so the contact is the partner and their org_members role is
 * 'partner'; the organization is the client business.
 *
 * Never throws: identity must never fail an assessment. Server-only.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { captureServerException } from '@/lib/analytics/server'
import { EMPLOYEE_COUNT_OPTIONS, INDUSTRY_OPTIONS } from '@/lib/constants/india'
import { normalizeIndianMobile } from '@/lib/identity/phone'
import { normaliseEmail } from './legacy-user'

export interface IdentityDetails {
  email?: string | null
  fullName?: string | null
  phone?: string | null
  companyName?: string | null
  state?: string | null
  employeeCount?: string | null
  industry?: string | null
}

export interface ResolvedIdentity {
  contactId: string | null
  organizationId: string | null
  /** Spread into the assessment / entitlement insert. Empty when nothing resolved. */
  columns: { contact_id?: string; organization_id?: string }
}

const NONE: ResolvedIdentity = { contactId: null, organizationId: null, columns: {} }

function clean(v: string | null | undefined): string | null {
  const t = typeof v === 'string' ? v.trim() : ''
  return t === '' ? null : t
}

/** '50-99 employees' / '50-99' -> '50-99' when it is one of our bands. Mirrors the backfill SQL. */
export function sizeBandCode(value: string | null | undefined): string | null {
  const v = clean(value)?.toLowerCase().replace(/\s*employees$/, '')
  if (!v) return null
  return EMPLOYEE_COUNT_OPTIONS.find((o) => o.value.toLowerCase() === v)?.value ?? null
}

/** Matches an INDUSTRY_OPTIONS value or label, case-insensitively. */
export function industryCode(value: string | null | undefined): string | null {
  const v = clean(value)?.toLowerCase()
  if (!v) return null
  return INDUSTRY_OPTIONS.find((o) => o.value.toLowerCase() === v || o.label.toLowerCase() === v)?.value ?? null
}

type Db = SupabaseClient<any, any, any> // eslint-disable-line @typescript-eslint/no-explicit-any

async function resolveContact(db: Db, details: IdentityDetails): Promise<string | null> {
  const email = normaliseEmail(details.email)
  if (!email) return null
  const row: Record<string, string> = { email, last_seen_at: new Date().toISOString() }
  const fullName = clean(details.fullName)
  const phone = normalizeIndianMobile(details.phone)
  if (fullName) row.full_name = fullName
  if (phone) row.phone = phone
  // Upsert only sends the given columns, so missing values never blank out stored ones.
  const { data, error } = await db.from('contacts').upsert(row, { onConflict: 'email' }).select('id').single()
  if (error) throw error
  return (data?.id as string | undefined) ?? null
}

async function resolveOrganization(db: Db, details: IdentityDetails, contactId: string | null): Promise<string | null> {
  const name = clean(details.companyName)
  const profile = {
    state: clean(details.state),
    size_band: clean(details.employeeCount),
    size_band_code: sizeBandCode(details.employeeCount),
    industry: clean(details.industry),
    industry_code: industryCode(details.industry),
  }
  if (!name && !profile.state && !profile.size_band && !profile.industry) return null

  // Same contact + same company name (case/space-insensitive) => same organization.
  if (contactId && name) {
    const { data: existing, error: findError } = await db
      .from('organizations')
      .select('id')
      .eq('created_by_contact_id', contactId)
      .eq('name_key', name.toLowerCase())
      .maybeSingle()
    if (findError) throw findError
    if (existing?.id) {
      const refresh = Object.fromEntries(Object.entries(profile).filter(([, v]) => v !== null))
      if (Object.keys(refresh).length > 0) {
        const { error: updateError } = await db.from('organizations').update(refresh).eq('id', existing.id)
        if (updateError) throw updateError
      }
      return existing.id as string
    }
  }

  const { data, error } = await db
    .from('organizations')
    .insert({ name, ...profile, created_by_contact_id: contactId })
    .select('id')
    .single()
  if (error) throw error
  return (data?.id as string | undefined) ?? null
}

export async function resolveContactAndOrg(
  db: Db,
  details: IdentityDetails | null | undefined,
  opts: { route: string; asPartner?: boolean; preparerId?: string | null }
): Promise<ResolvedIdentity> {
  if (!details) return NONE
  try {
    const contactId = await resolveContact(db, details)
    const organizationId = await resolveOrganization(db, details, contactId)

    if (contactId && organizationId) {
      const { error } = await db
        .from('org_members')
        .upsert(
          { organization_id: organizationId, contact_id: contactId, role: opts.asPartner ? 'partner' : 'owner' },
          { onConflict: 'organization_id,contact_id', ignoreDuplicates: true }
        )
      if (error) void captureServerException(error, { route: opts.route, step: 'org_members_upsert' })
    }
    if (contactId && opts.preparerId) {
      const { error } = await db.from('report_preparers').update({ contact_id: contactId }).eq('id', opts.preparerId)
      if (error) void captureServerException(error, { route: opts.route, step: 'report_preparers_contact' })
    }

    const columns: ResolvedIdentity['columns'] = {}
    if (contactId) columns.contact_id = contactId
    if (organizationId) columns.organization_id = organizationId
    return { contactId, organizationId, columns }
  } catch (error) {
    void captureServerException(error, { route: opts.route, step: 'resolve_identity' })
    return NONE
  }
}

/**
 * Consent ledger (DPDP). Records a grant for an email; no-op without one.
 * `ip` is hashed before storage. Never throws.
 */
export async function recordConsent(
  db: Db,
  input: { email: string | null | undefined; purpose: 'terms' | 'privacy_policy' | 'marketing' | 'deadline_reminders' | 'lead_followup' | 'report_delivery'; policyVersion: string; source: string; ip?: string | null },
  route: string
): Promise<void> {
  try {
    const contactId = await resolveContact(db, { email: input.email })
    if (!contactId) return
    let ipHash: string | null = null
    if (input.ip) {
      const { createHash } = await import('crypto')
      ipHash = createHash('sha256').update(input.ip).digest('hex')
    }
    const { error } = await db.from('consents').insert({
      contact_id: contactId,
      purpose: input.purpose,
      policy_version: input.policyVersion,
      source: input.source,
      ip_hash: ipHash,
    })
    if (error) throw error
  } catch (error) {
    void captureServerException(error, { route, step: 'record_consent' })
  }
}
