/**
 * The one place submit routes find-or-create the legacy `public.users` row.
 *
 * Before 2026-11-30 every route had its own copy of this, with three bugs:
 * emails were matched case-sensitively, an existing row was never updated
 * with the latest details, and errors were swallowed. Server-only.
 */

import type { SupabaseClient } from '@supabase/supabase-js'
import { captureServerException } from '@/lib/analytics/server'

/** `assessments.user_id` is NOT NULL: rows with no usable contact belong here. */
export const ANONYMOUS_USER_ID = '00000000-0000-0000-0000-000000000000'

export function normaliseEmail(email: string | null | undefined): string | null {
  const e = (email ?? '').trim().toLowerCase()
  return e.includes('@') ? e : null
}

export interface LegacyUserDetails {
  email?: string | null
  fullName?: string | null
  phone?: string | null
  companyName?: string | null
  state?: string | null
  employeeCount?: string | null
  industry?: string | null
}

function present(v: string | null | undefined): v is string {
  return typeof v === 'string' && v.trim() !== ''
}

/**
 * Returns the users.id for this email (creating or refreshing the row), or
 * ANONYMOUS_USER_ID when there is no email or the write fails. Never throws.
 */
export async function upsertLegacyUser(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  details: LegacyUserDetails | null | undefined,
  route: string
): Promise<string> {
  const email = normaliseEmail(details?.email)
  if (!details || !email) return ANONYMOUS_USER_ID

  // Only overwrite with values that were actually given.
  const fields: Record<string, string> = {}
  if (present(details.fullName)) fields.full_name = details.fullName.trim()
  if (present(details.phone)) fields.phone = details.phone.trim()
  if (present(details.companyName)) fields.company_name = details.companyName.trim()
  if (present(details.state)) fields.registered_state = details.state
  if (present(details.employeeCount)) fields.employee_count = details.employeeCount
  if (present(details.industry)) fields.industry_type = details.industry

  try {
    const { data: existing, error: findError } = await supabase
      .from('users')
      .select('id')
      .eq('email', email)
      .maybeSingle()
    if (findError) throw findError

    if (existing?.id) {
      if (Object.keys(fields).length > 0) {
        const { error: updateError } = await supabase.from('users').update(fields).eq('id', existing.id)
        if (updateError) void captureServerException(updateError, { route, step: 'users_update' })
      }
      return existing.id as string
    }

    const { data: created, error: insertError } = await supabase
      .from('users')
      .insert({ email, full_name: fields.full_name ?? '', is_deleted: false, marketing_consent: false, ...fields })
      .select('id')
      .single()

    if (insertError) {
      // Lost a race with a concurrent submission for the same email.
      if (insertError.code === '23505') {
        const { data: raced } = await supabase.from('users').select('id').eq('email', email).maybeSingle()
        if (raced?.id) return raced.id as string
      }
      throw insertError
    }
    return (created?.id as string | undefined) ?? ANONYMOUS_USER_ID
  } catch (error) {
    void captureServerException(error, { route, step: 'users_upsert' })
    return ANONYMOUS_USER_ID
  }
}
