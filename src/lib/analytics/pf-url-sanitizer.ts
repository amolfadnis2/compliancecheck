/**
 * The PF calculator keeps its state in the URL (?b=<basic>&o=<balance>…) and
 * share slugs (?s=) resolve to exact inputs. PostHog stamps the page URL and
 * referrer on every event, so without this those values would leave the
 * browser. This before_send hook strips the query from any /calculator/pf
 * URL, keeping only utm_* params. Two paths skip before_send and are covered
 * separately: the page URL inside session recordings (stripPfFromRecording)
 * and the first-visit URL on feature-flag requests (stripPfFromFlagRequests).
 */

function isPfPath(pathname: string) {
  return pathname === '/calculator/pf' || pathname === '/calculator/pf/'
}

/** Remove every non-utm query param from a /calculator/pf URL; other URLs pass through. */
export function stripPfQuery(value: string): string {
  try {
    const u = new URL(value)
    if (!isPfPath(u.pathname) || !u.search) return value
    const keep = new URLSearchParams()
    u.searchParams.forEach((v, k) => {
      if (k.startsWith('utm_')) keep.set(k, v)
    })
    u.search = keep.toString()
    return u.toString()
  } catch {
    return value
  }
}

function scrub(obj: Record<string, unknown> | undefined) {
  if (!obj) return
  // Every string, not a list of keys: PostHog keeps adding URL properties
  // ($session_entry_url was missed that way). Non-URLs pass through unchanged.
  for (const [k, v] of Object.entries(obj)) {
    if (typeof v === 'string') obj[k] = stripPfQuery(v)
  }
}

/** Heatmap events key their data by page URL. */
function scrubHeatmap(properties: Record<string, unknown>) {
  const data = properties.$heatmap_data
  if (!data || typeof data !== 'object') return
  const out: Record<string, unknown[]> = {}
  for (const [url, points] of Object.entries(data as Record<string, unknown[]>)) {
    const key = stripPfQuery(url)
    out[key] = (out[key] ?? []).concat(points)
  }
  properties.$heatmap_data = out
}

interface CaptureLike {
  properties?: Record<string, unknown>
  $set?: Record<string, unknown>
  $set_once?: Record<string, unknown>
}

/** posthog.init({ before_send }) hook. Mutates and returns the event. */
export function pfBeforeSend<T extends CaptureLike | null>(event: T): T {
  if (!event) return event
  scrub(event.properties)
  scrub(event.$set)
  scrub(event.$set_once)
  if (event.properties) {
    scrub(event.properties.$set as Record<string, unknown> | undefined)
    scrub(event.properties.$set_once as Record<string, unknown> | undefined)
    scrubHeatmap(event.properties)
  }
  return event
}

/** session_recording.maskCapturedNetworkRequestFn: also applied to the page URL. */
export function stripPfFromRecording<T extends { name?: string }>(request: T): T {
  return request.name ? { ...request, name: stripPfQuery(request.name) } : request
}

interface FlagsClient {
  persistence?: { get_initial_props(): Record<string, unknown> }
  setPersonPropertiesForFlags(properties: Record<string, unknown>, reload?: boolean): void
}

/** Override the first-visit URLs that PostHog adds to /flags requests. */
export function stripPfFromFlagRequests(client: FlagsClient) {
  const clean: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(client.persistence?.get_initial_props() ?? {})) {
    if (typeof v === 'string' && stripPfQuery(v) !== v) clean[k] = stripPfQuery(v)
  }
  if (Object.keys(clean).length) client.setPersonPropertiesForFlags(clean, false)
}
