/**
 * Server-side PostHog capture — the backstop for revenue events, and server
 * error reporting for the payment routes.
 *
 * Browser events are lost to ad-blockers and closed tabs, which is exactly
 * when a payment can still complete (Razorpay webhook). The payment routes
 * call this so every paid/waived unlock is recorded regardless of the client.
 *
 * Plain fetch to PostHog's /capture/ endpoint — no extra dependency, no
 * module-level client (CLAUDE.md §3). Never throws: analytics must not fail a
 * payment.
 */

import { ANALYTICS_EVENTS } from './events'
import type { PaymentSucceededProps, PaymentFailedProps } from './events'

type ServerEventName =
  | typeof ANALYTICS_EVENTS.PAYMENT_SUCCEEDED
  | typeof ANALYTICS_EVENTS.PAYMENT_FAILED

/**
 * One distinct_id per buyer across browser and server: the lower-cased email
 * (see analyticsDistinctId in tracking.ts). Falls back to the given id when the
 * value is not an email (e.g. an assessment id).
 */
export function serverDistinctId(value: string): string {
  const v = value.trim()
  return v.includes('@') ? v.toLowerCase() : v
}

async function send(event: string, distinctId: string, properties: Record<string, unknown>): Promise<void> {
  const apiKey = process.env.NEXT_PUBLIC_POSTHOG_KEY
  if (!apiKey) return
  const host = (process.env.NEXT_PUBLIC_POSTHOG_HOST || 'https://us.i.posthog.com').replace(/\/$/, '')
  // A relative host (reverse proxy path) is only reachable from the browser.
  if (!host.startsWith('http')) return

  await fetch(`${host}/capture/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      event,
      distinct_id: distinctId,
      properties: { ...properties, $lib: 'server' },
      timestamp: new Date().toISOString(),
    }),
  })
}

export async function captureServerEvent(
  event: ServerEventName,
  distinctId: string,
  properties: PaymentSucceededProps | PaymentFailedProps
): Promise<void> {
  try {
    const revenue =
      event === ANALYTICS_EVENTS.PAYMENT_SUCCEEDED && 'payment_method' in properties
        ? properties.payment_method === 'waiver' ? 0 : properties.amount_inr
        : undefined

    await send(event, serverDistinctId(distinctId), {
      ...properties,
      ...(revenue !== undefined ? { revenue } : {}),
    })
  } catch (err) {
    console.error('[analytics/server] capture failed:', err)
  }
}

/**
 * Report a server-side error to PostHog Error Tracking. Logs to the console
 * as well (Netlify function logs), so callers can replace console.error with
 * this. Pass only non-personal context (route, ids) — never emails or phones.
 */
export async function captureServerException(
  error: unknown,
  context: { route: string; [key: string]: string | number | boolean | null | undefined }
): Promise<void> {
  console.error(`[${context.route}]`, error)
  try {
    const err = error instanceof Error ? error : new Error(typeof error === 'string' ? error : JSON.stringify(error))
    await send('$exception', `server_${context.route}`, {
      ...context,
      $process_person_profile: false,
      $exception_list: [
        {
          type: err.name || 'Error',
          value: err.message,
          mechanism: { handled: true, synthetic: false },
        },
      ],
      $exception_stack_trace_raw: err.stack,
    })
  } catch (err) {
    console.error('[analytics/server] exception capture failed:', err)
  }
}
