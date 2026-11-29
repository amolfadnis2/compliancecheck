/**
 * Session-replay text masking (posthog-provider: session_recording.maskTextFn).
 * Replaces anything shaped like an email address or an Indian mobile number
 * with asterisks of the same length, so replays never show contact details
 * wherever the app renders them.
 */

const EMAIL_RE = /[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]+/g
// Indian mobiles in the forms the app shows: 9876543210, +91 98765 43210,
// 919876543210. The leading (^|\D) group stands in for a lookbehind, which is
// a syntax error on Safari < 16.4 and would break the whole bundle there.
const PHONE_RE = /(^|\D)((?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5})(?!\d)/g

export function maskPersonalText(text: string): string {
  return text
    .replace(EMAIL_RE, (m) => '*'.repeat(m.length))
    .replace(PHONE_RE, (_m, lead: string, phone: string) => lead + '*'.repeat(phone.length))
}
