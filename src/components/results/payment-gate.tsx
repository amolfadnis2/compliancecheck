'use client'

import { useState, useEffect } from 'react'
import { CheckCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { analytics } from '@/lib/analytics/tracking'
import { trackGoogleAdsPurchase } from '@/lib/analytics/google-ads'
import type { AssessmentType } from '@/lib/constants/assessment-types'
import { getSampleReportPath } from '@/lib/pdf/sample-report-paths'
import { normalizeIndianMobile } from '@/lib/identity/phone'
import { requestNewsletterSignup } from '@/lib/newsletter/client'
import { ConsentFields, type ConsentFieldsValue } from '@/components/identity/ConsentCheckboxes'
import { toConsentPayload } from '@/lib/assessments/contact-details'

// Minimal type for the client-side Razorpay Checkout widget
interface RazorpayOptions {
  key: string
  amount: number
  currency: string
  order_id: string
  name: string
  description: string
  prefill?: { email?: string; contact?: string }
  handler: (response: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) => void
  modal?: { ondismiss?: () => void }
}

interface RazorpayInstance {
  open: () => void
  on: (event: 'payment.failed', cb: (response: { error?: { description?: string } }) => void) => void
}

declare global {
  interface Window {
    Razorpay: new (options: RazorpayOptions) => RazorpayInstance
  }
}

function loadRazorpayScript(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (document.getElementById('razorpay-checkout-js')) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.id = 'razorpay-checkout-js'
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Failed to load Razorpay'))
    document.head.appendChild(script)
  })
}

interface PaymentGateProps {
  title?: string
  description?: string
  priceINR: number
  features?: string[]
  onPaid: () => void
  // Provide these to enable live Razorpay + promo flow.
  // Omitting them falls back to beta (calls onPaid directly).
  assessmentId?: string
  assessmentType?: AssessmentType
  // Contact details already captured (e.g. Step 0) — prefilled, still editable.
  defaultEmail?: string
  defaultPhone?: string
  // Estimated penalty range from the summary, shown under the price so the
  // buyer weighs the fee against the fines. Omit when exposure is low.
  penaltyExposure?: string
}

export function PaymentGate({
  title = 'Unlock your full compliance report',
  description,
  priceINR,
  features = [
    'Full gap analysis with exact legal provisions',
    'Priority-ranked action plan',
    'Per-issue penalty exposure',
    'Downloadable PDF report',
  ],
  onPaid,
  assessmentId,
  assessmentType,
  defaultEmail,
  defaultPhone,
  penaltyExposure,
}: PaymentGateProps) {
  const [email, setEmail] = useState(defaultEmail ?? '')
  // Optional: where the detailed report is sent on WhatsApp.
  const [phone, setPhone] = useState(defaultPhone ?? '')
  const [promoCode, setPromoCode] = useState('')
  const [showPromo, setShowPromo] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // New-flow rows always pass defaultEmail (consent was taken on the contact
  // step). Without one — rows saved before that step existed — or when the
  // buyer changes it to another address, take consent here for the new one.
  // (Inline trim + lower-case: normaliseEmail lives in a server-only module.)
  const sameEmail = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const needsConsent = !defaultEmail || !sameEmail(email, defaultEmail)
  const [consent, setConsent] = useState<ConsentFieldsValue>({ required: false, deadlineReminders: false, marketing: false })
  const [consentError, setConsentError] = useState<string | undefined>(undefined)
  const consentBody = needsConsent ? { consent: toConsentPayload(consent) ?? undefined } : {}

  const isLiveMode = !!assessmentId && !!assessmentType
  // "See what you get before you pay" — the report is the product, so a buyer
  // deciding on a few thousand rupees should be able to read one first.
  const samplePath = assessmentType ? getSampleReportPath(assessmentType) : null

  // Funnel props shared by every payment event from this gate.
  const funnel = isLiveMode
    ? { assessment_type: assessmentType!, assessment_id: assessmentId!, amount_inr: priceINR }
    : null

  useEffect(() => {
    if (funnel) {
      analytics.paywallViewed(funnel)
    } else {
      analytics.pricingPageViewed({ source: 'assessment_complete', current_tier: 'free', assessment_type: assessmentType })
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const validateEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)

  // Blank is fine (WhatsApp is optional); anything typed must be a valid mobile.
  const normalizedPhone = normalizeIndianMobile(phone)
  const validateContact = (): boolean => {
    if (!validateEmail(email)) {
      setError('Please enter a valid email address')
      return false
    }
    if (phone.trim() && !normalizedPhone) {
      setError('Please enter a valid 10-digit Indian mobile number, or leave it blank')
      return false
    }
    if (needsConsent && !consent.required) {
      setError(null)
      setConsentError('Please agree to the Terms and Privacy Policy to continue')
      return false
    }
    // The marketing box is the newsletter opt-in. Independent of the payment
    // outcome; the server emails a confirmation link and ignores repeats.
    if (needsConsent && consent.marketing) void requestNewsletterSignup(email.trim(), 'checkout')
    return true
  }

  const handlePayClick = async () => {
    if (!funnel) {
      // Beta stub: not a real checkout, so record a feature-gate hit rather
      // than polluting checkout conversion metrics
      analytics.featureGateHit({ feature: 'pdf_export', current_tier: 'free', attempted_action: 'view_paid_report', assessment_type: assessmentType })
      onPaid()
      return
    }

    if (!validateContact()) return

    // Key the browser session to the buyer's email so it joins the
    // server-side payment_succeeded event (same distinct_id).
    analytics.identify(email, { email })
    analytics.checkoutStarted(funnel)

    setLoading(true)
    setError(null)

    try {
      const orderRes = await fetch('/api/payment/create-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessmentId, assessmentType, email, phone: normalizedPhone ?? undefined, ...consentBody }),
      })
      const orderData = await orderRes.json()

      if (orderData.alreadyPaid) {
        onPaid()
        return
      }
      if (!orderRes.ok) {
        analytics.paymentFailed({ ...funnel, stage: 'create_order', error: orderData.error })
        throw new Error(orderData.error || 'Failed to create order')
      }

      await loadRazorpayScript()

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        order_id: orderData.orderId,
        name: 'ComplianceCheck',
        description: 'Compliance Assessment Report',
        prefill: normalizedPhone ? { email, contact: `+${normalizedPhone}` } : { email },
        handler: async (response) => {
          try {
            const verifyRes = await fetch('/api/payment/verify', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_order_id: response.razorpay_order_id,
                razorpay_signature: response.razorpay_signature,
                assessmentId,
                assessmentType,
                email,
                phone: normalizedPhone ?? undefined,
              }),
            })
            if (verifyRes.ok) {
              trackGoogleAdsPurchase({ valueInr: priceINR, transactionId: response.razorpay_payment_id })
              onPaid()
            } else {
              const err = await verifyRes.json()
              analytics.paymentFailed({ ...funnel, stage: 'verify', error: err.error })
              setError(err.error || 'Payment verification failed. Contact support.')
            }
          } catch {
            analytics.paymentFailed({ ...funnel, stage: 'verify' })
            setError('Payment verification failed. Contact support.')
          } finally {
            setLoading(false)
          }
        },
        modal: {
          ondismiss: () => {
            analytics.checkoutAbandoned(funnel)
            setLoading(false)
          },
        },
      })
      rzp.on('payment.failed', (response) => {
        analytics.paymentFailed({ ...funnel, stage: 'checkout', error: response.error?.description })
      })
      rzp.open()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong')
      setLoading(false)
    }
  }

  const handlePromoApply = async () => {
    if (!funnel) return
    if (!validateContact()) return
    if (!promoCode.trim()) {
      setError('Please enter a promo code')
      return
    }

    analytics.identify(email, { email })
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/payment/redeem-waiver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ assessmentId, assessmentType, code: promoCode, email, phone: normalizedPhone ?? undefined, ...consentBody }),
      })
      const data = await res.json()

      if (!res.ok) throw new Error(data.error || 'Invalid promo code')

      analytics.promoRedeemed({ ...funnel, succeeded: true })
      onPaid()
    } catch (err) {
      analytics.promoRedeemed({ ...funnel, succeeded: false, error: err instanceof Error ? err.message : undefined })
      setError(err instanceof Error ? err.message : 'Invalid promo code')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="max-w-md mx-auto">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="text-2xl font-bold text-blue-900">
            ₹{priceINR.toLocaleString('en-IN')}
          </p>
          <p className="text-sm text-blue-700 mt-1">One-time assessment report</p>
        </div>

        {penaltyExposure && (
          <p className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-lg px-3 py-2" data-testid="penalty-exposure">
            <span className="font-semibold">Compare with the fines:</span> {penaltyExposure}
          </p>
        )}

        <ul className="text-sm text-gray-600 space-y-1.5">
          {features.map((f) => (
            <li key={f} className="flex items-center gap-2">
              <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" aria-hidden="true" />
              {f}
            </li>
          ))}
        </ul>

        {samplePath && (
          <a
            href={samplePath}
            target="_blank"
            rel="noopener noreferrer"
            className="block text-center text-sm font-medium text-blue-700 hover:text-blue-800 underline"
          >
            See a full sample report before you pay (PDF)
          </a>
        )}

        {isLiveMode && (
          <div className="space-y-2">
            <Input
              type="email"
              placeholder="Email (report + receipt)"
              aria-label="Email for your report and receipt"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
            />
            <Input
              type="tel"
              inputMode="tel"
              placeholder="WhatsApp number (optional)"
              aria-label="WhatsApp number to receive your report (optional)"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={loading}
            />
            <p className="text-xs text-gray-500">
              Your detailed report is emailed to you. Add a WhatsApp number to send it there in one tap.
            </p>
            {needsConsent && (
              <ConsentFields
                value={consent}
                onChange={(v) => {
                  setConsent(v)
                  if (v.required) setConsentError(undefined)
                }}
                error={consentError}
              />
            )}
          </div>
        )}

        {error && (
          <p className="text-sm text-red-600">{error}</p>
        )}

        <Button
          onClick={handlePayClick}
          disabled={loading}
          className="w-full bg-blue-700 hover:bg-blue-800 h-12"
        >
          {loading ? 'Processing…' : isLiveMode ? `Pay ₹${priceINR.toLocaleString('en-IN')} & Unlock` : 'Free in beta — View Report'}
        </Button>

        {isLiveMode && (
          <p className="text-xs text-gray-500 text-center">
            Not useful? Reply to your receipt email within 7 days for a full refund.
          </p>
        )}

        {isLiveMode && (
          <div className="text-center">
            {!showPromo ? (
              <button
                onClick={() => setShowPromo(true)}
                className="text-xs text-gray-400 hover:text-gray-600 underline"
              >
                Have a promo code?
              </button>
            ) : (
              <div className="space-y-2 mt-2">
                <Input
                  placeholder="Enter promo code"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  disabled={loading}
                  className="text-center uppercase"
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handlePromoApply}
                  disabled={loading}
                  className="w-full"
                >
                  Apply code
                </Button>
              </div>
            )}
          </div>
        )}

        {!isLiveMode && (
          <p className="text-xs text-gray-400 text-center">Payment will be enabled in a future release.</p>
        )}
      </CardContent>
    </Card>
  )
}
