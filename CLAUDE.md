# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

---

# ComplianceCheck Development Constitution

> **Read this first in every session.** These rules are non-negotiable and encode lessons learned from production incidents. Violating any of them will cause build failures, data loss, or incorrect UI.

---

## Thinking Framework

These principles govern how to approach every task in this project. They bias toward caution over speed; for trivial tasks, use judgment.

### A. Think Before Coding — don't assume, don't hide confusion, surface tradeoffs

- **Ask, don't assume.** If something is unclear, ask before writing a single line. Never make silent assumptions about intent, architecture, or requirements.
- State your assumptions explicitly before implementing.
- If multiple interpretations exist, present them — don't pick one silently.
- If something is unclear, stop. Name what's confusing. Ask.
- **Flag uncertainty explicitly.** If you are not confident about an approach or technical detail, say so before proceeding. Confidence without certainty causes more damage than admitting a gap.
- **Suggest better approaches.** Always be open to — and proactively surface — ideas that are cleaner, more durable, or have longer-lasting impact than a tactical fix. If a simpler approach exists, say so; push back when warranted.

### B. Simplicity First — minimum code that solves the problem, nothing speculative

- **Simplest solution first.** Always implement the simplest thing that could work. Do not add abstractions or flexibility that weren't explicitly requested.
- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios. (This does not relax the required handling in this file — e.g. §11 Database Persistence try/catch, `captureServerException`, local fallback IDs.)
- If you write 200 lines and it could be 50, rewrite it.
- Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### C. Surgical Changes — touch only what you must, clean up only your own mess

- **Don't touch unrelated code.** If a file or function is not directly part of the current task, do not modify it, even if you think it could be improved.
- Don't "improve" adjacent code, comments, or formatting. Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it — don't delete it. (When deletion *is* the task, follow §12 Dead Code Policy.)
- When your changes create orphans, remove the imports / variables / functions that **your** changes made unused. Don't remove pre-existing dead code unless asked.
- The test: every changed line should trace directly to the user's request.

### D. Goal-Driven Execution — define success criteria, loop until verified

Turn tasks into verifiable goals:
- "Add validation" → write tests for invalid inputs, then make them pass.
- "Fix the bug" → write a test that reproduces it, then make it pass.
- "Refactor X" → ensure tests pass before and after.

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently; weak ones ("make it work") need constant clarification. In this project, "verified" always includes the §2 gate (`npm run lint` + `npm run build`) and the relevant `npx vitest` tests.

**These principles are working if:** diffs contain fewer unnecessary changes, fewer rewrites are needed due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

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

## 8. Supabase — Anonymous Writes Go Through Service-Role API Routes

Since `20261130000100_lock_down_grants_and_policies.sql`, the `anon` role (the public key in every browser) can only **read the five reference tables** (`statutory_params`, `epf_interest_rates`, `state_pt_slabs`, `state_s_and_e`, `gst_rates_by_hsn`) and call `get_pf_share`. It has no INSERT / UPDATE / DELETE anywhere, and new tables start with no anon / authenticated grants (default privileges revoked).

- **Anonymous submissions** (assessments, feedback, suggestions, OTP, leads…) are written by API routes / server actions with the **service-role** client, which bypasses RLS. Do **not** add `WITH CHECK (true)` policies or anon grants for them.
- **Signed-in browser paths** that remain (each with an owner-scoped RLS policy and a narrow grant to `authenticated`): register page → own `users` row (no `is_admin`) + own `consent_logs`; own `profiles` SELECT/UPDATE (not `email` / `email_verified_at`); own `events` SELECT/INSERT; own `pf_calc_saved`; own `assessments` / `companies` / `payments` SELECT.
- A new table that genuinely needs a browser write must get **both** an explicit `GRANT … TO authenticated` (column-limited where it matters) **and** an owner-scoped policy — never `TO anon`, never `WITH CHECK (true)`.
- Test schema changes locally: `PGHOST=/tmp PGPORT=5499 PGUSER=postgres supabase/tests/run.sh` (production baseline + new migrations + `supabase/tests/*.test.sql`). See `docs/supabase-migration-drift-2026-11-30.md`.

## 9. Constants — Single Source of Truth

| What | Import From |
|------|-------------|
| `ASSESSMENT_TYPES`, `ASSESSMENT_PRICING`, `getAssessmentDisplayName`, `ASSESSMENT_LAST_REVIEWED` | `@/lib/constants/assessment-types` |
| `INDIAN_STATES`, `EMPLOYEE_COUNT_OPTIONS`, `INDUSTRY_OPTIONS`, `RUPEE` | `@/lib/constants/india` |
| `ANALYTICS_EVENTS` | `@/lib/analytics/events` |
| `SCORING_VERSIONS` (bump when a scorer's numbers change — `tests/unit/scoring-versions.test.ts` enforces it) | `@/lib/assessments/scoring-versions` |

Database lookup tables mirror these and must stay in step: `ref_assessment_types` (every `assessment_type`, FK-enforced — a type missing there makes every insert of it fail; `tests/unit/assessment-types-seed.test.ts`), `ref_size_bands` / `ref_industries` (from `EMPLOYEE_COUNT_OPTIONS` / `INDUSTRY_OPTIONS`). A new type = add it to `ASSESSMENT_TYPES`, `SCORING_VERSIONS` and a new migration inserting into `ref_assessment_types`.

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

### Step 0 — Business details only; contact details last (all 8)
```
Step 0 (business + screening) → questions → <ContactDetailsStep> → <AssessmentSummary> → <PaymentGate> → paid report
```
- **Step 0** asks only what changes which questions appear: `<BusinessDetailsFields>` (`state → employeeCount → industry`, from `INDIAN_STATES` / `EMPLOYEE_COUNT_OPTIONS` / `INDUSTRY_OPTIONS` — never hardcode dropdown lists) + the type's own screening, with `<PreparedForClientSection>` above it. Per type: Statutory Health, Labour Code = business fields; Food = business fields with industry pre-selected `Hospitality`; DPDP = business fields + revenue + the 4 data-processing yes/no; GST = business fields + GST registered, turnover band, and (when registered) composition / e-commerce / inter-state goods yes/no; State-wise, POSH = **no** `<BusinessDetailsFields>` (size / state / industry are their own applicability questions with their own value sets); Auto Dealer = its applicability form (§14).
- **Contact** comes from `<ContactDetailsStep>` (`@/components/assessment/contact-details-step`) after the last question and before the summary: heading "Your results are ready", sub-line "Where should we save your report?", fields `fullName → email → phone → companyName`, then consent. Validation (`validateContactDetails`, `@/lib/assessments/contact-details`): name ≥ 2, valid email, phone `/^[6-9]\d{9}$/` (required), company ≥ 2. No score teaser before the form. The row is saved here (Auto Dealer: `/contact`, §14).
- **Consent:** `<ConsentFields>` (`@/components/identity/ConsentCheckboxes`) = one **required** box (`ASSESSMENT_CONSENT.requiredLabel`, `@/lib/constants/consent`, links to `/terms` + `/privacy`) + optional deadline-reminders / product-updates boxes. Client sends `consent` from `toConsentPayload`; every route rejects a body without `consent.required === true` with **400** `{ success: false, error: 'consent_required' }` (`parseConsentPayload` / `consentRequiredResponse`) and records purposes `terms`, `privacy_policy`, `report_delivery` (+ `deadline_reminders` / `marketing` when ticked) via `recordAssessmentConsent` (`@/lib/consent/assessment-consent`, never throws), `source` = the assessment type. Bump `ASSESSMENT_CONSENT.version` when the wording changes.
- **Shared blocks — use them, don't hand-build:** `<ContactDetailsStep>`, `<ConsentFields>`, `<BusinessDetailsFields>`, `<YesNoButtons>`, `<AssessmentProgress>`, `useAssessmentSubmit(type, endpoint)` (POST with `partnerSubmitFields` + `consent` + `acquisition`, double-submit guard, `local_`/`temp_` copy to localStorage, `onPartnerSubmitted`, clears the draft only for a saved row (a `local_`/`temp_` id keeps it so the user can submit again), redirects to `/results/[id]`), `useAssessmentDraft(key, legacyStage)` (localStorage draft; no re-save after submit). Auto Dealer uses its own phase components (§14) but the same contact step.
- Events `contact_step_viewed` / `_submitted` / `_abandoned` fire from `<ContactDetailsStep>` (props `assessment_type`, `is_partner`, `questions_answered`; no PII).
- Calculators (incl. Gratuity) never gate results behind contact details.

**Partner mode (all 8 paid assessments, §19):** Step 0 renders `<PreparedForClientSection>` ("Who is this assessment for?" My own company / A client, default own; + firm block). When "A client" is chosen, `<BusinessDetailsFields>` labels read "Client …", and the contact step relabels to "Your name", "Your email", "Your WhatsApp number" (the partner's own — the report is owned by and delivered to them) and "Client company name". Leaving Step 0 runs `validatePartnerFirm()` (firm block + attestation; the message goes to `<PreparedForClientSection error>`), and `validatePartnerStep` (firm + the partner's contact) runs at the contact step's submit. Field order is unchanged.

### Light Theme Only
The site defaults to dark, but `/assessment/*` and `/results/*` are designed in light colours only, so `forcedThemeFor` (`@/lib/theme/forced-theme`) forces light there and `<ThemeToggle>` hides itself. Don't add `dark:` variants to those pages; a new assessment-type route outside those paths must be added to `forcedThemeFor`.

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
- `<ContactDetailsStep>`, `<ConsentFields>`, `<BusinessDetailsFields>`, `<YesNoButtons>`, `<AssessmentProgress>`, `useAssessmentSubmit`, `useAssessmentDraft` (see Step 0 above)
- `<EmailGate>` from `@/components/identity/EmailGate` — only on the free OTP path, which runs for a type whose payment `live` flag is off (`<GatedResults>` on `/results/[id]`, POSH's in-page gate); no live paid assessment shows an OTP gate
- `<FeedbackForm>` on all 8 paid report views (`<DownloadWithFeedback>` on `/results/[id]`; POSH and Auto Dealer open it from a "Share quick feedback" link)
- `<AssessmentSummary>` from `@/components/results/assessment-summary` — the one pre-payment summary page for all 8 types (score, critical gaps, top 3 action headlines, category scores vs peers, legal references, checkout). Feed it `UnifiedSummaryData` via `buildSummaryData` / `toSummary` (POSH) / `toAutoDealerSummary`, overlaid with `withPeerAverages`. Never put the user's own remediation steps, section-level citations or penalties in the summary, and never a fine estimate worked out from the score. `<ReportOffer>` (price, button to checkout, one worked fix) sits near the top; its example comes from the public sample report via `@/lib/payment/sample-fixes`, and `tests/unit/sample-fixes.test.ts` fails if a rule changes without it.
- `<WhatsAppShareButton>` from `@/components/results/whatsapp-share-button` on every paid report view (built into `<DownloadWithFeedback>`)

### PDF Generation
Partner mode: `UnifiedReportData.preparedBy` (and `AutoDealerReportData.preparedBy`) switches the cover, footer, closing box and disclaimer to the partner's branding via `src/lib/pdf/partner-branding.ts`; absent, the PDF is unchanged. Adapters attach it with `withPreparedBy` from the row's `prepared_by`; call `withReportLogo` (`@/lib/partner/logo`) before generating so the logo is embedded.

All assessments use `generateUnifiedReportBlob` from `src/lib/pdf/unified-report-generator.ts` via the `report-data-adapter.ts` adapters (Auto Dealer excepted, §14: `src/lib/pdf/auto-dealer-report.ts`). Never create a new standalone PDF generator. Every report has: action plan (0-30 / 31-90 / 90+ days), a portal link per action, peer-average column, legal references appendix.
- Every scorable question needs a rule with `governmentRef`, `actionIfNonCompliant` and `officialLink` (a single URL, or the office to approach as text) — `tests/unit/report-adapters.test.ts` enforces this, and that each rule's key equals its `questionId`.
- "Content last reviewed" (summary + PDF + sitemap `lastModified`) comes from `ASSESSMENT_LAST_REVIEWED`. Bump a type's date whenever you re-check its questions/rules against the law.
- Server-side PDF for any type: `generatePaidReportPdf` in `src/lib/report/paid-report.ts` (ownership + entitlement checked) — used by the email and share routes.

### Payments (all 8 assessments are paid and live: the original 7 since 2026-10-27, GST Compliance since 2026-12-13)
- Price + live switch: `ASSESSMENT_PRICES` in `@/lib/constants/assessment-types`. Copy (home cards, landing pricing cards, how-it-works, schema.org Offers) derives from it — never hardcode a price.
- Flow: free `<AssessmentSummary>` teaser → `<PaymentGate>` (email + Razorpay or promo) → `/api/payment/create-order` → `/verify` (+ `/webhook` backstop) → `assessment_entitlements` row `paid`/`waived` → full report + gated PDF.
- Promo codes are checked and counted only by `redeem_promo_code()` (one locked transaction: count + `promo_redemptions` row; `release_promo_code()` gives the use back if the entitlement write fails). Never read-then-update `used_count` in code. Migration `20261218000000_atomic_promo_redemption.sql` **must be applied before deploying** the route that calls it, or every promo redemption returns 500. A waiver's `payment_succeeded` has `amount_inr: 0` and `list_price_inr`.
- `assessment_entitlements` has **no** anon / authenticated grants or policies on purpose (`20261027000000`, `20261130000100`): it is the paywall, and only service-role API routes may read or write it.
- `<PaymentGate>` asks for email (required) and a WhatsApp number (optional, stored normalised as `91XXXXXXXXXX` in `assessment_entitlements.phone`), both prefilled from the contact step (`defaultEmail` / `defaultPhone`; `/results/[id]` reads them from the row with `checkoutPrefillFromRow`, `@/lib/payment/checkout-prefill`). It shows `<ConsentFields>` only when there is no `defaultEmail` (rows saved before the contact step existed) or the buyer changes the email to a different address; `/create-order` and `/redeem-waiver` then record that consent.
- Delivery: email via `/api/email/send-report` (server-rendered PDF + share link); WhatsApp via `wa.me` with a signed link from `/api/report/share-link` → `/api/report/share/<token>` (30 days, entitlement re-checked on each open). No WhatsApp Business API.
- When payment is live, POSH and Auto Dealer show `<AssessmentSummary>` → `<PaymentGate>` with no OTP step, like the `/results/[id]` types.
- Settle a Razorpay payment only through `findOrderEntitlement` + `settleOrder` (`@/lib/payment/settle-order`): the entitlement row holds just the latest order id, and only the call that flips the row to `paid` may capture `payment_succeeded`.
- `/api/email/send-report` sends only the server-rendered report of a saved assessment. Never let it take a file, company name or score from the request.
- Funnel events (`paywall_viewed`, `checkout_started`, `payment_succeeded`, `payment_failed`, `checkout_abandoned`, `promo_redeemed`, `paid_report_viewed`) go through `analytics.*`; revenue events are also captured server-side via `@/lib/analytics/server`.

### Database Persistence
Every assessment submit handler MUST:
1. Write to Supabase (not just localStorage)
2. Return a local fallback ID (`local_${Date.now()}`) if Supabase is unconfigured — never return a 500 on missing env vars
3. Be wrapped in `try/catch` — never let an unhandled rejection reach the client
4. Report every Supabase error with `captureServerException` — never swallow it or only `console.error` it (silently failing inserts lost months of food-business, state-wise and DPDP rows)
5. Get the legacy user id from `upsertLegacyUser` (`@/lib/persistence/legacy-user`) — case-insensitive email, refreshes details, falls back to `ANONYMOUS_USER_ID`; never hand-roll a `users` insert
6. Spread, in this order: `...partner.columns`, `...identity.columns` (from `resolveContactAndOrg`, `@/lib/persistence/identity`), `...submissionMeta(type, body, isPartner)` (`@/lib/persistence/acquisition`: `question_set_version`, `scoring_version`, `acquisition`, `channel`)
7. After the row is saved, call `recordFromRow` (`@/lib/persistence/answers-findings`) to write `assessment_answers` + `findings`
8. Send `acquisition: getAcquisition()` (`@/lib/analytics/entry-source`) in the client's submit body (`useAssessmentSubmit` does)
9. Return 400 `consent_required` before any DB write when the required consent is missing, and record consent with `recordAssessmentConsent` after the save (see Step 0)

### Data model (from 2026-11-30)
Fresh-database source of truth: `supabase/baseline/20261130_live_schema.sql` + `supabase/migrations/2026113*` onward (older migration files are history only — see `docs/supabase-migration-drift-2026-11-30.md`). Test schema changes with `supabase/tests/run.sh`.
- **People & businesses:** `contacts` (one per email, `citext`, phone `91XXXXXXXXXX`), `organizations` (the assessed business; raw + normalised size/industry codes), `org_members` (role `owner` / `partner` / …), `consents` (purpose-specific grants + withdrawals — write via `recordConsent`). Every table that carries a person or business has nullable `contact_id` / `organization_id`. Legacy `users` / `companies` are still dual-written until the deferred contract build.
- **Analysis:** `assessment_answers` (one row per question, no PII), `findings` (one per report action item, with `status` / owner / due date / evidence — never reset a status on re-submit), view `all_assessments` (all three tables in one shape; admin stats read it). Backfill both tables for old rows with `POST /api/admin/backfill-findings` (admin, idempotent).
- **Commerce:** `orders` + `order_items` next to `assessment_entitlements` (still the paywall); helpers in `@/lib/payment/orders` never throw. GST invoice numbers `CC/26-27/000123` come only from `assign_invoice_number()` (consecutive per Indian FY, paid orders with an amount only). Never generate one in code and never reuse one.
- **Retention (pg_cron, UTC):** `pf-calc-purge-expired` 20:30 (PF sessions 180 d, shares 90 d), `otp-attempts-purge` 20:40 (OTP rows 30 d).
- **Erasure / access:** `/api/me/delete` marks the contact for deletion and withdraws consents; `/api/me/export` includes everything linked to the contact (`@/lib/persistence/subject-data`). Both only for a confirmed email.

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
- `src/components/assessment/company-details-form.tsx` (zero importers once all 7 assessments moved contact details to `<ContactDetailsStep>` after the questions — deleted 2026-12-07)
- `src/app/calculators/compliance-penalty-calculator/components/{HeroNumber,TopRisksList,ExposureBreakdown}.tsx` (showed the invented "typical risk" figures; replaced by `PenaltyList` + `NextAssessment` — deleted 2026-12-26)
- `src/app/api/auth/otp/{request,verify}/route.ts` (zero callers since Auto Dealer dropped its email-code check; only `/contact` may write `user_email` — deleted 2026-12-27)

---

## 13. POSH Assessment Specifics

POSH writes to a **separate** `posh_assessments` table (not the generic `assessments` table). This is intentional — POSH has extra columns (applicability_responses, full_name, phone) that don't fit the generic schema cleanly.

RLS policy in `supabase/migrations/20260504000000_create_posh_assessments_table.sql`.

Do not fold `posh_assessments` into `assessments` without a deliberate schema migration plan.

It carries the same shared columns as `assessments` (`contact_id`, `organization_id`, versions, `acquisition`, `channel`) and appears in the `all_assessments` view; its `assessment_type` default is `'posh'` (FK to `ref_assessment_types`).

---

## 14. Auto Dealer Assessment Specifics

The auto-dealer assessment is **intentionally different** from all other assessments:
- Multi-phase architecture (applicability → 4 compliance phases)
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
order route has been deleted. Everything else above (multi-phase, server-side
jsPDF) remains auto-dealer-specific.

**Contact after the questions (2026-12-06).** `/api/assessment/auto-dealer/start` creates the row with **no** contact (`user_email` null, no contact / organization yet). After phase 6 the results page gets **403** `contact_required` from `report.pdf` (JSON or PDF) while the row has no saved email, and shows `<ContactDetailsStep>`; `POST /api/assessment/auto-dealer/contact` saves name / email / phone / company + consent onto the row and resolves contact / org identity (400 `consent_required`; **409** `contact_already_set` when a different email is already saved). Then summary → `<PaymentGate>`. The email-code (OTP) check is gone: `email_verified` no longer gates anything (`paid-report.ts` releases the report once an email is saved). Migration `20261206000000_auto_dealer_contact_after_questions.sql` (`user_email` nullable) **must be applied before deploying this code**, or every `/start` insert fails. Known leftover: the baseline RLS policy `ada_owner_select` still requires `email_verified = true`, which new rows never set — harmless today (no browser code reads that table), drop it in a future migration.

Like POSH, `auto_dealer_assessments` carries the shared identity / version / acquisition columns and appears in `all_assessments`; its findings come from `gap_analysis` (passed to `recordFromRow`), refreshed on every phase save.

---

## 15. Penalty Exposure Calculator

Shows only amounts the law sets: `PENALTY_RULES` (`src/lib/calculators/penalty-exposure/rules.ts`), each with a section, official link and fix. **Never add up fines, weight them by likelihood, or quote compliance statistics** (the old "typical risk" used invented gap rates). `fine: null` = amount not yet read in an official copy of the Act (Gazette / ministry PDF): the page names the section instead; never fill it from a Bill or a legal site. Bump `PENALTIES_CHECKED_ON` only after re-checking every rule. Rules with `startsOn` (DPDP, 13 May 2027) are listed apart as not yet in force: move them when the date passes. PF / ESIC late payment interest and damages are in `late-payment.ts`. `recommendAssessment()` picks the one main button; names and prices come from `describeAssessment`. Buttons link straight to `/assessment/...`, without `?src=blog` (sales reports drop that as bots).

The email box takes `<ConsentFields>`; `/api/calculators/penalty-report` builds the PDF itself from the form's answers (each checked against the form's own options; never accept a file or free text), allows 5 sends an hour per IP and 3 per address, and returns 400 `consent_required` without it and records consent (`source` `penalty_calculator`). Events go through typed `analytics.penalty*` helpers. Emails the report via Resend, then best-effort saves a row to `assessments` with `assessment_type = 'penalty_exposure'` (valid from `20261130000800`), contact/company in `responses.userDetails`. The save never fails the request; errors go to `captureServerException`.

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

- **Scope:** the 8 paid assessments only. Free calculators are untouched.
- **Pricing:** none of its own — the partner pays the normal `ASSESSMENT_PRICES` price at `<PaymentGate>` (Razorpay `name` stays "ComplianceCheck": we are the merchant of record) and bills their client themselves.
- **Client side:** `<PreparedForClientSection>` + `@/lib/partner/partner-store` (`validatePartnerFirm`, `validatePartnerStep`, `partnerSubmitFields`, `onPartnerSubmitted`). Each Step 0 checks the firm block with `validatePartnerFirm()` before leaving; the contact step checks everything with `validatePartnerStep` and the submit spreads `partnerSubmitFields(...)` into its body.
- **Server side:** every submit route calls `resolvePartnerSubmission(supabase, body)` and spreads `partner.columns` into its insert. For a self-submission `columns` is `{}`, so normal assessments never depend on the migration. An invalid `preparedBy` silently means "self" — never a failed assessment.
- **Data:** `report_preparers` (service-role only, keyed by email, latest details) + `submission_mode` / `preparer_id` / `prepared_by` (snapshot) on `assessments`, `posh_assessments`, `auto_dealer_assessments`, and `submission_mode` / `preparer_id` on `assessment_entitlements`. Logos live in the public `report-logos` bucket, uploaded only via `POST /api/partner/logo`; `isAllowedLogoUrl` restricts fetches to that bucket.
- **Delivery:** summary + paid views show `<PartnerBrandBar>`; `/api/email/send-report` uses `partnerEmailHtml` with `"<Firm> via ComplianceCheck"` as sender name and reply-to the partner; WhatsApp text names the firm.
- **Analytics:** `analytics.registerPartnerContext` (super properties `submission_mode`, `is_partner`, `preparer_designation`, `preparer_id`), `analytics.setPartnerGroup` (PostHog group `preparer`), events `partner_*` (branded downloads / emails are `report_downloaded` / `report_emailed` carrying those super properties); server revenue events carry the same fields via `partnerEventProps`. Never send the client's company name or contacts to PostHog.
- **Admin:** `/admin/partners`.
- **Acquisition:** `/for-professionals` is the landing page for ads/outreach. Its buttons open assessments with `?partner=1`, which `<PreparedForClientSection>` reads to pre-select "A client". Paid purchases are reported to Google Ads via `trackGoogleAdsPurchase` (`@/lib/analytics/google-ads`) from `<PaymentGate>`, because Google Ads cannot import PostHog conversions.
- Phase 2 (client fills in via a partner link, verified partner profile, partner dashboard) is planned, not built.

---

## 20. Weekly Newsletter

Migration: `20261130002000_newsletter.sql`. Code: `src/lib/newsletter/`, `src/app/api/newsletter/`, `src/app/newsletter/`, `netlify/functions/newsletter-weekly.mts`.

- **Opt-in only.** Only people who tick the newsletter box — the optional marketing checkbox in `ConsentCheckboxes` / `ConsentFields`, whose label is `NEWSLETTER_CONSENT_TEXT` (contact step of every paid assessment, `<PaymentGate>` when it takes consent, the penalty calculator, `<EmailGate>`) — or use the home-page `<NewsletterSignup>` are added. Registered users were **not** backfilled — do not import existing emails from `profiles`, `assessments` or `assessment_entitlements` into the list.
- **Double opt-in.** `/api/newsletter/subscribe` stores a `pending` row with the exact `NEWSLETTER_CONSENT_TEXT` shown on screen and emails a confirmation link; the row becomes `active` only via the button on `/newsletter/confirm`. Email links always open a page with a button (never a GET that changes state) so mail scanners cannot confirm/unsubscribe/send.
- **Tables** `newsletter_subscribers` and `newsletter_issues` are service-role only (RLS on, no policies) — a deliberate exception to §8, like `assessment_entitlements`.
- **Weekly flow.** Monday ~08:50 IST the scheduled function calls `/api/newsletter/draft`, which builds the issue from blog posts dated in the last 7 days (IST) plus `WHATS_NEW` launches, saves it as a draft and emails `NEWSLETTER_APPROVER_EMAIL` a preview. Nothing reaches subscribers until the approver clicks **Approve and send** on `/newsletter/approve`. No new content → no draft, no email.
- **Announcing launches.** Add one entry to `src/lib/newsletter/whats-new.ts` when a calculator / assessment / feature ships. Blog posts are picked up automatically — don't list them there.
- **Sending** is our own Resend batch send (100 per request, idempotency-keyed, resumable), with a per-recipient unsubscribe link plus RFC 8058 `List-Unsubscribe` / `List-Unsubscribe-Post` one-click headers.

---

*Last updated: 2026-12-13 by Claude Code (8th paid assessment: GST Compliance Health Check at ₹499 + free ungated GST rate / registration / late-fee calculators in `src/lib/calculators/gst/`; previous: 2026-12-07 assessment baseline — business-only Step 0, contact details + consent after the questions, shared blocks)*  
*This file supersedes any conflicting instructions in other docs.*
