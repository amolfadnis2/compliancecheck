const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * How the Download / Email buttons get a report PDF.
 * - `server`: saved row (UUID) + owner email: the server renders it from the
 *   stored row (ownership + entitlement checked).
 * - `ask_email`: saved row but no email known on this page: ask for it. Never
 *   build it client-side: the browser cannot read the row, so it would be empty.
 * - `local`: `local_` / `temp_` fallback ids (no server copy): built from
 *   localStorage in the browser.
 */
export function reportDeliveryPath(id: string, email: string | null | undefined): 'server' | 'ask_email' | 'local' {
  if (!UUID_PATTERN.test(id)) return 'local'
  return email?.trim() ? 'server' : 'ask_email'
}
