# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

# ComplianceCheck Development Constitution

> **Read this first in every session.** These rules are non-negotiable and encode lessons learned from production incidents. Violating any of them will cause build failures, data loss, or incorrect UI.

---

## Thinking Framework

These principles govern how to approach every task in this project:

1. **Ask, don't assume.** If something is unclear, ask before writing a single line. Never make silent assumptions about intent, architecture, or requirements.

2. **Simplest solution first.** Always implement the simplest thing that could work. Do not add abstractions or flexibility that weren't explicitly requested.

3. **Don't touch unrelated code.** If a file or function is not directly part of the current task, do not modify it, even if you think it could be improved.

4. **Flag uncertainty explicitly.** If you are not confident about an approach or technical detail, say so before proceeding. Confidence without certainty causes more damage than admitting a gap.

5. **Suggest better approaches.** Always be open to — and proactively surface — ideas that are cleaner, more durable, or have longer-lasting impact than a tactical fix.

---

## 0. Commands

```bash
npm run dev      # Start Next.js dev server on localhost:3000
npm run build    # Production build (type-check + compile)
npm run lint     # ESLint — must be zero errors before committing
npx vitest       # Run unit tests (vitest — no npm test script defined)
npx vitest run src/path/to/file.test.ts  # Run a single test file
```

Required environment variables (create `.env.local`):
```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=
NEXT_PUBLIC_POSTHOG_KEY=
NEXT_PUBLIC_POSTHOG_HOST=
RESEND_API_KEY=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
NEXT_PUBLIC_RAZORPAY_KEY_ID=
RAZORPAY_WEBHOOK_SECRET=        # /api/payment/webhook — backstop when the buyer closes the tab before /verify
REPORT_SHARE_SECRET=            # signs the 30-day report links sent on WhatsApp / in the report email
NEXT_PUBLIC_GOOGLE_ADS_ID=       # optional, AW-XXXXXXXXXX — loads the Google tag (off when unset)
NEXT_PUBLIC_GOOGLE_ADS_PURCHASE_LABEL=  # optional — Google Ads purchase conversion label, fired on Razorpay success
NEWSLETTER_SECRET=               # signs newsletter confirm/unsubscribe/approve links; also the bearer token for /api/newsletter/draft
NEWSLETTER_APPROVER_EMAIL=       # who receives each weekly draft for approval
NEWSLETTER_FROM=                 # optional — sender, default "ComplianceCheck <noreply@compliancecheck.co.in>"
```

---

## 1. Git & Branch Rules

- **Active branch is `master`** — not `main`. Always confirm with `git branch` before pushing.
- Push to `origin master` only unless you have been explicitly told to use a feature branch.
- Never force-push to `master`. Never skip hooks (`--no-verify`).
- Commit message format: imperative mood, present tense, one line summary + optional body.

---

## 2. Build & Lint Gate

Every commit that touches source files MUST pass both before pushing:

```bash
npm run lint    # zero errors — ESLint errors block Netlify build
npm run build   # zero errors — type errors block deployment
```

ESLint config: `.eslintrc.json` — extends `next/core-web-vitals` + `next/typescript`.  
Unused variables prefixed with `_` are exempt. No other exceptions.

---

## 3. Service Client Initialisation (Netlify Build Safety)

**Never instantiate service clients at module level.** Netlify evaluates module-level code at build time when env vars are absent, causing build failures.

**Wrong:**
```typescript
const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!)
```

**Correct (lazy-init pattern):**
```typescript
let _supabase: ReturnType<typeof createClient> | null = null
function getSupabase() {
  if (!_supabase) {
    _supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )
  }
  return _supabase
}
```

Applies to: Supabase (`createClient`), Resend (`new Resend(...)`), Razorpay (`new Razorpay(...)`).

---

## 4. Score Arithmetic — `??` Not `||`

A score of **0 is a valid, meaningful value** (0% compliant = worst case). Using `||` will treat 0 as falsy and substitute the default, corrupting results.

**Wrong:**
```typescript
const score = data.overall_score || 0      // 0 → 0  (ok by accident)
const score = assessment.overall_score || 50  // 0 → 50  (WRONG — shows 50% for 0% compliant!)
```

**Correct:**
```typescript
const score = data.overall_score ?? 0
const score = assessment.overall_score ?? 0
```

Use `??` everywhere a number could legitimately be 0: scores, counts, indices.

---

## 5. jsPDF — ASCII Only

jsPDF's default font (Helvetica) cannot render non-ASCII characters. They appear as blank boxes or cause silent truncation.

**Always run text through `cleanText()` before any `doc.text()` call:**

```typescript
function cleanText(text: string): string {
  return text
    .replace(/[‘’‚‛]/g, "'")   // Smart single quotes
    .replace(/[“”„‟]/g, '"')   // Smart double quotes
    .replace(/–/g, '-')                        // En-dash
    .replace(/—/g, '--')                       // Em-dash
    .replace(/•/g, '*')                        // Bullet
    .replace(/ /g, ' ')                        // Non-breaking space
    .replace(/…/g, '...')                      // Ellipsis
    .replace(/₹/g, 'Rs.')                      // ₹ (Unicode escape)
    .replace(/₹/g, 'Rs.')                           // ₹ (literal)
    .replace(/[^\x00-\x7F]/g, '')                  // Strip remaining non-ASCII
}
```

This function exists in `src/lib/pdf/unified-report-generator.ts`. Do not duplicate it; import it.

---

## 6. JSX — No Raw Apostrophes

Unescaped apostrophes inside JSX text cause ESLint errors that **block the Netlify build**.

**Wrong:**
```tsx
<p>Don't miss this step</p>
<p>Company's details</p>
```

**Correct:**
```tsx
<p>Don&apos;t miss this step</p>
<p>Company&apos;s details</p>
```

---

## 7. Shell — `cmd` Not PowerShell

When running npm or git commands in terminal, use `cmd` shell syntax. PowerShell uses different quoting, path separators, and environment variable syntax that can break commands.

---

## 8. Supabase — Every Anonymous-Write Table Needs an RLS INSERT Policy

Any table that receives writes from unauthenticated users MUST have an explicit RLS INSERT policy, or the write will be silently rejected.

```sql
-- Pattern for anonymous assessment inserts:
ALTER TABLE public.my_table ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Allow anonymous inserts" ON public.my_table
  FOR INSERT WITH CHECK (true);
```

After adding any new table that will receive anonymous writes, verify the policy exists before deploying.

---

## 9. Constants — Single Source of Truth

| What | Import From |
|------|-------------|
| `ASSESSMENT_TYPES`, `ASSESSMENT_PRICING`, `getAssessmentDisplayName`, `ASSESSMENT_LAST_REVIEWED` | `@/lib/constants/assessment-types` |
| `INDIAN_STATES`, `EMPLOYEE_COUNT_OPTIONS`, `INDUSTRY_OPTIONS`, `RUPEE` | `@/lib/constants/india` |
| `ANALYTICS_EVENTS` | `@/lib/analytics/events` |

**Never** hardcode assessment type strings like `'statutory_health'`. Always use `ASSESSMENT_TYPES.STATUTORY_HEALTH`.  
**Never** import from the legacy flat file `@/lib/constants` (it is being phased out).

---

## 10. Analytics — Use Typed Constants, Not String Literals

**Wrong:**
```typescript
posthog.capture('assessment_completed', { ... })
posthog.capture('report_downloaded', { ... })
```

**Correct:**
```typescript
import { analytics } from '@/lib/analytics'
analytics.assessmentCompleted({ assessment_type: ASSESSMENT_TYPES.DPDP, ... })
analytics.reportDownloaded({ ... })
```

The `analytics` object in `src/lib/analytics/tracking.ts` wraps every event with type-safe props and guards against PostHog not being loaded. Use it everywhere.

**Observability conventions (2026-11-29):**
- The browser sends to `/ingest` (reverse proxy in `next.config.mjs` → `us.i.posthog.com`) so ad-blockers don't drop events. Don't point `api_host` back at posthog.com.
- **One distinct_id per person: the lower-cased email.** Call `analytics.identify(email, …)` (it normalises via `analyticsDistinctId`); never identify by Supabase user id (pass it as the `supabase_user_id` property) and never use `posthog.alias`. Server events use `serverDistinctId` in `@/lib/analytics/server`.
- `payment_succeeded` is captured **server-side only** (verify / webhook / redeem-waiver). Don't add a browser copy — it double-counts revenue.
- Server errors in API routes: `captureServerException(error, { route, ...non-PII ids })` from `@/lib/analytics/server` (also logs to console). Client errors are autocaptured (`capture_exceptions`); error boundaries call `posthog.captureException`.
- Replays mask emails/phones via `maskPersonalText` (`@/lib/analytics/replay-mask`). Never put emails, phones or client company names in exception context or event properties.

---

## 11. Assessment Page Standards (from `ASSESSMENT_BASELINE_STANDARD.md`)

Every assessment page MUST conform to all of the following:

### Step 0 — Company Details Form (7 fields, exact order)
```
fullName → email → phone → companyName → state → employeeCount → industry
```
Use `INDIAN_STATES`, `EMPLOYEE_COUNT_OPTIONS`, `INDUSTRY_OPTIONS` from `@/lib/constants/india`. Never hardcode dropdown lists.

**Exception — DPDP and Gratuity Calculator:** these two flows intentionally do **not** collect `fullName`/`email`/`phone`/`companyName` before showing value, per the 2026-07 growth-plan fix (`docs/Fixes as on 9 July.md`, fix #1 and #4). DPDP's Step 0 still collects `state`/`employeeCount`/`industry`/`revenue` and the 4 data-processing yes/no questions — these genuinely personalise which assessment questions are shown, so they stay — but contact info is deferred to a later gate. **Which gate depends on payment state:** DPDP's payment went live at ₹2,499 in the same 2026-07 batch (`docs/superpowers/plans/2026-07-09-dpdp-payment-live.md`), so for DB-backed rows the results page's `isPaymentLive('dpdp')` branch now intercepts *before* the free flow — email is captured by `<PaymentGate>`'s own email field at checkout, not by `<GatedResults>`/`<EmailGate>`. The `local_`/`temp_` fallback path (DB write failures) now shows a "couldn't save — try again" page for every paid type instead of the OTP gate, so `<GatedResults>`/`<EmailGate>` only run for an assessment whose `live` flag is off. One known consequence: a user who completes DPDP but never pays now leaves no email at all (no free-teaser lead capture) — this was not an explicit decision in either plan and is flagged as an open question, not a resolved one. The Gratuity Calculator drops the gate entirely: calculator inputs and results show immediately, matching the homepage's "No signup required. Free forever." promise for calculators. Do not extend this exception to any other assessment type without an explicit decision — every other assessment (`statutory_health`, `labour_code`, `state_wise_compliance`, `food_business`, `posh`, `auto_dealer`) still follows the full 7-field Step 0 above.

**Partner mode (all 7 paid assessments, §19):** Step 0 also renders `<PreparedForClientSection>` above the 7 fields. When ticked, the name / email / phone fields are relabelled as the *partner's own* (the report is owned by and delivered to them) and company / state / size / industry as the client's. Field order is unchanged.

### Yes/No Buttons
```typescript
// Yes (selected)
className="bg-green-700 hover:bg-green-800 text-white"
// No (selected)
className="bg-red-700 hover:bg-red-800 text-white"
```

### Icons
```typescript
import { CheckCircle, XCircle } from 'lucide-react'  // NOT CheckCircle2
```

### Auto-Advance
```typescript
setTimeout(() => handleNext(), 800)  // Always 800ms — do not change
```

### Progress Bar
```tsx
<Progress
  value={progressPercentage}
  className="h-3 [&>div]:bg-green-600"
  aria-label={`Assessment progress: ${progressPercentage}% complete`}
/>
```
Always `h-3`. Always `aria-label`. Always `[&>div]:bg-green-600`. Both applicability and compliance phases.

### Required Shared Components
- `<AssessmentHeader>` from `@/components/assessment/assessment-header`
- `<EmailGate>` from `@/components/identity/EmailGate` (gates results behind email)
- `<FeedbackForm>` accessible via results page after completion
- `<AssessmentSummary>` from `@/components/results/assessment-summary` — the one pre-payment summary page for all 7 types (score, critical gaps, top 3 action headlines, category scores vs peers, legal references, checkout). Feed it `UnifiedSummaryData` via `buildSummaryData` / `toSummary` (POSH) / `toAutoDealerSummary`, overlaid with `withPeerAverages`. Never put remediation steps, section-level citations or penalties in the summary.
- `<WhatsAppShareButton>` from `@/components/results/whatsapp-share-button` on every paid report view (built into `<DownloadWithFeedback>`)

### PDF Generation
Partner mode: `UnifiedReportData.preparedBy` (and `AutoDealerReportData.preparedBy`) switches the cover, footer, closing box and disclaimer to the partner's branding via `src/lib/pdf/partner-branding.ts`; absent, the PDF is unchanged. Adapters attach it with `withPreparedBy` from the row's `prepared_by`; call `withReportLogo` (`@/lib/partner/logo`) before generating so the logo is embedded.

All assessments use `generateUnifiedReportBlob` from `src/lib/pdf/unified-report-generator.ts` via the `report-data-adapter.ts` adapters (Auto Dealer excepted, §14: `src/lib/pdf/auto-dealer-report.ts`). Never create a new standalone PDF generator. Every report has: action plan (0-30 / 31-90 / 90+ days), a portal link per action, peer-average column, legal references appendix.
- Every scorable question needs a rule with `governmentRef`, `actionIfNonCompliant` and `officialLink` (a single URL, or the office to approach as text) — `tests/unit/report-adapters.test.ts` enforces this, and that each rule's key equals its `questionId`.
- "Content last reviewed" (summary + PDF + sitemap `lastModified`) comes from `ASSESSMENT_LAST_REVIEWED`. Bump a type's date whenever you re-check its questions/rules against the law.
- Server-side PDF for any type: `generatePaidReportPdf` in `src/lib/report/paid-report.ts` (ownership + entitlement checked) — used by the email and share routes.

### Payments (all 7 assessments are paid and live since 2026-10-27)
- Price + live switch: `ASSESSMENT_PRICES` in `@/lib/constants/assessment-types`. Copy (home cards, landing pricing cards, how-it-works, schema.org Offers) derives from it — never hardcode a price.
- Flow: free `<AssessmentSummary>` teaser → `<PaymentGate>` (email + Razorpay or promo) → `/api/payment/create-order` → `/verify` (+ `/webhook` backstop) → `assessment_entitlements` row `paid`/`waived` → full report + gated PDF.
- `assessment_entitlements` has **no** anon RLS policies on purpose (`20261027000000`): it is the paywall, and only service-role API routes may read or write it. This is the one exception to §8.
- `<PaymentGate>` asks for email (required) and a WhatsApp number (optional, stored normalised as `91XXXXXXXXXX` in `assessment_entitlements.phone`).
- Delivery: email via `/api/email/send-report` (server-rendered PDF + share link); WhatsApp via `wa.me` with a signed link from `/api/report/share-link` → `/api/report/share/<token>` (30 days, entitlement re-checked on each open). No WhatsApp Business API.
- When payment is live, POSH shows `<AssessmentSummary>` → `<PaymentGate>` with no separate OTP step (checkout captures the email), like the `/results/[id]` types. Auto Dealer keeps its OTP gate (§14).
- Funnel events (`paywall_viewed`, `checkout_started`, `payment_succeeded`, `payment_failed`, `checkout_abandoned`, `promo_redeemed`, `paid_report_viewed`) go through `analytics.*`; revenue events are also captured server-side via `@/lib/analytics/server`.

### Database Persistence
Every assessment submit handler MUST:
1. Write to Supabase (not just localStorage)
2. Return a local fallback ID (`local_${Date.now()}`) if Supabase is unconfigured — never return a 500 on missing env vars
3. Be wrapped in `try/catch` — never let an unhandled rejection reach the client

---

## 12. Dead Code Policy

As of 2026-06-12 all files in the original dead-code list have been deleted. The policy stands: if you confirm a file has zero importers and no callers, add it to this list before deleting.

Historical list (confirmed gone):
- `src/lib/pdf/report-generator.ts`
- `src/lib/pdf/posh-report-generator.ts`
- `src/lib/pdf/report-template.tsx`
- `src/components/results/download-buttons-with-feedback.tsx`
- `src/components/assessment/auto-save.tsx`
- `src/app/api/assessment/submit/route.ts`
- `src/app/api/assessment/create/route.ts`
- `src/app/api/assessment/free-submit/route.ts`
- `src/app/api/assessment/[id]/pdf/route.tsx`
- `src/lib/analytics/useAssessmentAnalytics.ts` (zero importers — deleted 2026-06-12)
- `src/components/results/statutory-health-summary.tsx` (replaced by the shared `src/components/results/assessment-summary.tsx` + `UnifiedSummaryData` — deleted)
- `src/app/assessment/Landing/page.tsx` + its CSS module (unreachable: `next.config` permanently redirects `/assessment/Landing` to the statutory-health landing page; still carried "₹999 post-beta" copy — deleted 2026-10-27)
- `src/app/api/assessment/auto-dealer/pay/route.ts` (zero callers; superseded by `/api/payment/create-order` — deleted 2026-10-27)
- `src/lib/pdf/labour-code-compliance-rules.ts` (zero importers; the live Labour Code rules are `src/lib/assessments/labour-code-rules.ts`, whose keys had drifted from the question ids — the 6 missing rules were ported from this file before it was deleted 2026-11-22)

---

## 13. POSH Assessment Specifics

POSH writes to a **separate** `posh_assessments` table (not the generic `assessments` table). This is intentional — POSH has extra columns (applicability_responses, full_name, phone) that don't fit the generic schema cleanly.

RLS policy in `supabase/migrations/20260504000000_create_posh_assessments_table.sql`.

Do not fold `posh_assessments` into `assessments` without a deliberate schema migration plan.

---

## 14. Auto Dealer Assessment Specifics

The auto-dealer assessment is **intentionally different** from all other assessments:
- Multi-phase architecture (applicability → 4 compliance phases)
- OTP-based email verification (not the general `<EmailGate>`)
- Server-side PDF generation (jsPDF in API route, not client-side)
- Writes to `auto_dealer_assessments` table (not `assessments`)
- 600ms auto-advance (by design for its phase structure)

Do not attempt to standardise these divergences — they are architectural decisions, not bugs.

**Payment is now converged onto the unified stack** (framework open-item O-2). Payment is
live (`isPaymentLive('auto_dealer')` is true since 2026-10-27), so the checkout uses the shared
`<PaymentGate>` → `/api/payment/create-order` + `/verify`, and paid/waived state
lives in `assessment_entitlements` (not the inline `payment_status` column). The
gated PDF route (`report.pdf/route.ts`) reads entitlement via `getEntitlement()`
and returns **402** for the binary PDF when unpaid. The single flat price is
**₹2,999** (framework O-1). The legacy inline `payment_status` / "free in beta"
branch only runs if the flag is turned back off; the old `/api/assessment/auto-dealer/pay`
order route has been deleted. Everything else above (multi-phase, OTP, server-side
jsPDF) remains auto-dealer-specific.

---

## 15. Penalty Exposure Calculator

Writes nothing to Supabase by design (email-only flow via Resend). If DB persistence is added, use `assessments` table with `assessment_type = 'penalty_exposure'` and add the type to the relevant migration.

---

## 16. Supabase Client Selection

Three distinct clients in `src/lib/supabase/` — pick the right one:

| Client | File | Use When |
|--------|------|----------|
| Browser | `client.ts` | Client components (uses anon key) |
| Server | `server.ts` | Server Components, reads cookies for auth session |
| Admin | `admin.ts` | API routes that need to bypass RLS (service role key) |

`createAdminClient()` throws if env vars are missing — never call it from client components.

---

## 17. Admin Dashboard

Protected route at `/admin` — uses a separate auth flow in `src/app/admin/(auth)/login`. The dashboard at `/admin/(dashboard)/assessments` reads from all assessment tables via `src/app/api/admin/stats/`. TypeScript types for admin data live in `src/types/` (not in lib).

---

## 18. Project Structure Quick Reference

```
src/
├── app/
│   ├── (auth)/                  # User auth routes (login, register, forgot-password)
│   ├── admin/                   # Admin dashboard (separate auth at admin/(auth)/login)
│   ├── api/assessment/          # Submit endpoints (one per assessment type)
│   │   └── auto-dealer/         # Multi-phase endpoints (keep separate)
│   ├── assessment/              # Assessment page routes
│   ├── assessments/landing/     # SEO landing pages per assessment type
│   ├── calculator/              # CTC, Gratuity calculators
│   ├── calculators/             # Penalty Exposure calculator
│   └── results/[id]/            # Shared results page (reads from Supabase by ID)
├── components/
│   ├── assessment/              # Shared assessment components (AssessmentHeader, etc.)
│   ├── identity/                # EmailGate, OTPInput, ConsentCheckboxes
│   ├── results/                 # DownloadButtons, GatedResults, LocalStorageResults
│   └── feedback/                # FeedbackForm (NPS)
├── lib/
│   ├── analytics/               # PostHog events, tracking, hooks
│   ├── assessments/             # Question definitions and scoring logic per type
│   ├── constants/               # assessment-types.ts, india.ts (single sources of truth)
│   ├── feature-flags/           # Env-var-backed flags (no runtime dependency)
│   ├── pdf/                     # unified-report-generator.ts + report-data-adapter.ts
│   └── supabase/                # browser.ts, server.ts, admin.ts clients
├── types/                       # Admin dashboard TypeScript types
└── supabase/migrations/         # All schema changes — never edit live DB directly
```

---

## 19. Partner Mode (CA / CS / lawyer / consultant white-label reports)

Plan: `docs/superpowers/plans/2026-11-01-partner-white-label.md`. Migration: `20261101000000_partner_mode.sql`.

- **Scope:** the 7 paid assessments only. Free calculators are untouched.
- **Pricing:** none of its own — the partner pays the normal `ASSESSMENT_PRICES` price at `<PaymentGate>` (Razorpay `name` stays "ComplianceCheck": we are the merchant of record) and bills their client themselves.
- **Client side:** `<PreparedForClientSection>` + `@/lib/partner/partner-store` (`validatePartnerStep`, `partnerSubmitFields`, `onPartnerSubmitted`). Each Step 0 validates before leaving and spreads `partnerSubmitFields(...)` into its submit body.
- **Server side:** every submit route calls `resolvePartnerSubmission(supabase, body)` and spreads `partner.columns` into its insert. For a self-submission `columns` is `{}`, so normal assessments never depend on the migration. An invalid `preparedBy` silently means "self" — never a failed assessment.
- **Data:** `report_preparers` (service-role only, keyed by email, latest details) + `submission_mode` / `preparer_id` / `prepared_by` (snapshot) on `assessments`, `posh_assessments`, `auto_dealer_assessments`, and `submission_mode` / `preparer_id` on `assessment_entitlements`. Logos live in the public `report-logos` bucket, uploaded only via `POST /api/partner/logo`; `isAllowedLogoUrl` restricts fetches to that bucket.
- **Delivery:** summary + paid views show `<PartnerBrandBar>`; `/api/email/send-report` uses `partnerEmailHtml` with `"<Firm> via ComplianceCheck"` as sender name and reply-to the partner; WhatsApp text names the firm.
- **Analytics:** `analytics.registerPartnerContext` (super properties `submission_mode`, `is_partner`, `preparer_designation`, `preparer_id`), `analytics.setPartnerGroup` (PostHog group `preparer`), events `partner_*` / `branded_report_*`; server revenue events carry the same fields via `partnerEventProps`. Never send the client's company name or contacts to PostHog.
- **Admin:** `/admin/partners`.
- **Acquisition:** `/for-professionals` is the landing page for ads/outreach. Its buttons open assessments with `?partner=1`, which `<PreparedForClientSection>` reads to pre-tick partner mode. Paid purchases are reported to Google Ads via `trackGoogleAdsPurchase` (`@/lib/analytics/google-ads`) from `<PaymentGate>`, because Google Ads cannot import PostHog conversions.
- Phase 2 (client fills in via a partner link, verified partner profile, partner dashboard) is planned, not built.

---

## 20. Weekly Newsletter

Migration: `20261109000000_newsletter.sql`. Code: `src/lib/newsletter/`, `src/app/api/newsletter/`, `src/app/newsletter/`, `netlify/functions/newsletter-weekly.mts`.

- **Opt-in only.** Only people who tick the newsletter checkbox (`<PaymentGate>`, `<EmailGate>` via `ConsentCheckboxes`) or use the home-page `<NewsletterSignup>` are added. Registered users were **not** backfilled — do not import existing emails from `profiles`, `assessments` or `assessment_entitlements` into the list.
- **Double opt-in.** `/api/newsletter/subscribe` stores a `pending` row with the exact `NEWSLETTER_CONSENT_TEXT` shown on screen and emails a confirmation link; the row becomes `active` only via the button on `/newsletter/confirm`. Email links always open a page with a button (never a GET that changes state) so mail scanners cannot confirm/unsubscribe/send.
- **Tables** `newsletter_subscribers` and `newsletter_issues` are service-role only (RLS on, no policies) — a deliberate exception to §8, like `assessment_entitlements`.
- **Weekly flow.** Monday ~08:50 IST the scheduled function calls `/api/newsletter/draft`, which builds the issue from blog posts dated in the last 7 days (IST) plus `WHATS_NEW` launches, saves it as a draft and emails `NEWSLETTER_APPROVER_EMAIL` a preview. Nothing reaches subscribers until the approver clicks **Approve and send** on `/newsletter/approve`. No new content → no draft, no email.
- **Announcing launches.** Add one entry to `src/lib/newsletter/whats-new.ts` when a calculator / assessment / feature ships. Blog posts are picked up automatically — don't list them there.
- **Sending** is our own Resend batch send (100 per request, idempotency-keyed, resumable), with a per-recipient unsubscribe link plus RFC 8058 `List-Unsubscribe` / `List-Unsubscribe-Post` one-click headers.

---

*Last updated: 2026-11-22 by Claude Code (regulatory update Oct–Nov 2026: Maharashtra Wage Rules, DPDP phases, 50% wage add-back, content-review dates)*  
*This file supersedes any conflicting instructions in other docs.*
