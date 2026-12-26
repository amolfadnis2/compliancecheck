'use client'

import posthog from 'posthog-js'
import { PostHogProvider as PHProvider } from 'posthog-js/react'
import { useEffect, Suspense } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { identifyUser, resetUser } from '@/lib/analytics/tracking'
import { pfBeforeSend, stripPfFromRecording } from '@/lib/analytics/pf-url-sanitizer'
import { recordVisit } from '@/lib/analytics/entry-source'
import { applyConsentToPostHog, getConsent, useConsent } from '@/lib/consent'
import { maskPersonalText } from '@/lib/analytics/replay-mask'

// Initialize PostHog only on client side
if (typeof window !== 'undefined') {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY!, {
    // Same-origin reverse proxy (next.config rewrites) so ad-blockers don't
    // drop events. ui_host keeps toolbar / replay links pointing at PostHog.
    api_host: '/ingest',
    ui_host: 'https://us.posthog.com',
    capture_pageview: false,
    capture_pageleave: true,
    // Error tracking: uncaught errors and unhandled rejections become
    // $exception events. Error boundaries report via posthog.captureException.
    capture_exceptions: true,
    // Session recording and surveys are switched on after the browser is idle
    // or the user first interacts (see DeferredFeatures). Pageviews and other
    // events are captured from init as before.
    disable_session_recording: true,
    disable_surveys: true,
    // Replays never show emails or phone numbers, wherever they are rendered
    // (results pages, "Report sent to …", partner bars). Inputs are already
    // masked by the project's maskAllInputs setting.
    session_recording: {
      // maskTextFn only runs on text matched by maskTextSelector, so match all.
      maskTextSelector: '*',
      maskTextFn: maskPersonalText,
      maskCapturedNetworkRequestFn: stripPfFromRecording,
    },
    // Strip PF calculator state (exact salary/balance) from URLs on every event.
    before_send: pfBeforeSend,
    // Cookie consent (@/lib/consent): until the visitor accepts, capture
    // without cookies or storage. Requires "Cookieless server hash mode" to be
    // enabled in the PostHog project settings, or these events are dropped.
    opt_out_capturing_by_default: true,
    cookieless_mode: 'on_reject',
  })
  applyConsentToPostHog(getConsent())
}

// Re-enable recording + surveys on first idle period or user interaction.
// set_config re-runs each feature's start-up, and project settings (sampling,
// linked flags, survey targeting) still decide whether they actually run.
function DeferredFeatures() {
  useEffect(() => {
    let done = false
    const events = ['pointerdown', 'keydown', 'scroll'] as const
    const enable = () => {
      if (done) return
      done = true
      cleanup()
      // Session recording only with cookie consent; surveys either way.
      posthog.set_config({ disable_session_recording: getConsent() !== 'granted', disable_surveys: false })
    }
    const idleId =
      'requestIdleCallback' in window
        ? window.requestIdleCallback(enable, { timeout: 5000 })
        : undefined
    const timeoutId = idleId === undefined ? window.setTimeout(enable, 3000) : undefined
    events.forEach((e) => window.addEventListener(e, enable, { once: true, passive: true }))
    function cleanup() {
      if (idleId !== undefined) window.cancelIdleCallback(idleId)
      if (timeoutId !== undefined) window.clearTimeout(timeoutId)
      events.forEach((e) => window.removeEventListener(e, enable))
    }
    return cleanup
  }, [])

  return null
}

// Page view tracker component - uses useSearchParams which requires Suspense
function PostHogPageViewInner() {
  const pathname = usePathname()
  const searchParams = useSearchParams()

  useEffect(() => {
    // Remember the previous in-site path for entry attribution: client-side
    // navigation never updates document.referrer.
    if (pathname) recordVisit(pathname)
  }, [pathname])

  useEffect(() => {
    if (pathname) {
      let url = window.origin + pathname
      if (searchParams && searchParams.toString()) {
        url = url + `?${searchParams.toString()}`
      }
      posthog.capture('$pageview', { '$current_url': url })
    }
  }, [pathname, searchParams])

  return null
}

// Wrap in Suspense boundary (required for useSearchParams in Next.js 14)
function PostHogPageView() {
  return (
    <Suspense fallback={null}>
      <PostHogPageViewInner />
    </Suspense>
  )
}

function AuthIdentifier() {
  useEffect(() => {
    const supabase = createClient()

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        identifyUser(session.user.email ?? session.user.id, { email: session.user.email, supabase_user_id: session.user.id })
      }
    })

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        identifyUser(session.user.email ?? session.user.id, { email: session.user.email, supabase_user_id: session.user.id })
      } else if (event === 'SIGNED_OUT') {
        resetUser()
      }
    })

    return () => subscription.unsubscribe()
  }, [])

  return null
}

// Start session recording when the visitor accepts cookies mid-visit.
function ConsentRecording() {
  const consent = useConsent()
  useEffect(() => {
    if (consent === 'granted') {
      posthog.set_config({ disable_session_recording: false })
    }
  }, [consent])
  return null
}

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  return (
    <PHProvider client={posthog}>
      <PostHogPageView />
      <AuthIdentifier />
      <DeferredFeatures />
      <ConsentRecording />
      {children}
    </PHProvider>
  )
}

// Export posthog for manual event tracking
export { posthog }
