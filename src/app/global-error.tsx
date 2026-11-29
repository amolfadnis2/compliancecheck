'use client'

// Root error boundary: catches errors in the root layout and any route without
// its own error.tsx. It replaces the whole document, so it renders its own
// <html>/<body> and cannot rely on the layout's providers.

import { useEffect } from 'react'
import posthog from 'posthog-js'

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('[global-error]', error)
    try {
      posthog.captureException(error, { boundary: 'global', digest: error.digest })
    } catch {
      /* analytics must never break the error page */
    }
  }, [error])

  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', background: '#f9fafb', margin: 0 }}>
        <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ maxWidth: 420, textAlign: 'center' }}>
            <h1 style={{ fontSize: 24, fontWeight: 700, color: '#111827' }}>Something went wrong</h1>
            <p style={{ color: '#4b5563' }}>
              Please try again. If you were in the middle of an assessment, your saved answers are not lost.
            </p>
            {error.digest && <p style={{ fontSize: 12, color: '#9ca3af' }}>Reference: {error.digest}</p>}
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', marginTop: 24 }}>
              <button
                onClick={reset}
                style={{ padding: '8px 16px', border: '1px solid #d1d5db', borderRadius: 6, background: '#fff', cursor: 'pointer' }}
              >
                Try again
              </button>
              {/* Plain <a>: a full reload is the safest recovery after a root-layout failure. */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a href="/" style={{ padding: '8px 16px', borderRadius: 6, background: '#15803d', color: '#fff', textDecoration: 'none' }}>
                Back to Home
              </a>
            </div>
          </div>
        </div>
      </body>
    </html>
  )
}
