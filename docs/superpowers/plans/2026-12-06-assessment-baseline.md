# Assessment Baseline (Project 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move contact details to a shared "Your results are ready" step after the last question in all 7 paid assessments, take recorded consent wherever we take an email, and replace per-page copies with shared building blocks.

**Architecture:** New pure helpers (consent payload, contact validation, submit, draft) carry the logic and the unit tests; thin React components (`<ContactDetailsStep>`, `<ConsentFields>`, `<BusinessDetailsFields>`) and hooks wrap them. Each assessment page is migrated in its own task and keeps its own questions, scoring and **route body shape** — pages map the shared `ContactDetails` into whatever their route already reads. Every submit route adds one consent check + `recordAssessmentConsent`.

**Tech Stack:** Next.js 14 App Router, React, TypeScript, Supabase (service role in routes), vitest (node env, `tests/unit/**/*.test.ts`), Playwright e2e (`tests/*.spec.ts`).

**Spec:** `docs/superpowers/specs/2026-12-06-assessment-baseline-design.md`

## Global Constraints

- Branch: `claude/nice-wright-wzqogb`. Every commit: `npm run lint` and `npm run build` zero errors; `npx vitest run` green.
- JSX text: no raw apostrophes (`&apos;`). Numbers that can be 0: `??`, never `||`.
- No module-level service clients (lazy-init, CLAUDE.md §3).
- Assessment types only via `ASSESSMENT_TYPES.*`; dropdowns only from `INDIAN_STATES`, `EMPLOYEE_COUNT_OPTIONS`, `INDUSTRY_OPTIONS` (`@/lib/constants/india`).
- Analytics only through typed `ANALYTICS_EVENTS` + `analytics.*`; no emails, phones or company names in event props.
- Yes/No styling, 800 ms auto-advance (Auto Dealer 600 ms), progress bar rules from CLAUDE.md §11 unchanged.
- Contact field order on the details step: `fullName → email → phone → companyName`, then consent. Validation: name ≥ 2 chars, valid email, phone `/^[6-9]\d{9}$/` (required), company ≥ 2 chars.
- Details-step copy: heading **"Your results are ready"**, sub-line **"Where should we save your report?"**. No score teaser before the form.
- Partner labels on the details step: "Your name", "Your email", "Your WhatsApp number", "Client company name".
- Required consent label (exact): **"I agree to the Terms and Privacy Policy and to ComplianceCheck storing these details to prepare and deliver my report"** with links to `/terms` and `/privacy`. Optional boxes keep today's `ConsentCheckboxes` text.
- Consent purposes recorded: required box → `terms`, `privacy_policy`, `report_delivery`; optional → `deadline_reminders`, `marketing`. `source` = the assessment type (or `penalty_calculator`).
- A submit without `consent.required === true` → HTTP 400 `{ success: false, error: 'consent_required' }`.
- Server persistence rules of CLAUDE.md §11 (try/catch, `local_` fallback when Supabase unconfigured, `captureServerException`, `upsertLegacyUser`, spread order, `recordFromRow`) stay intact in every route touched.
- `SCORING_VERSIONS` does not change (no scorer numbers change).

## Review Focus

1. **Refresh or back on the details step** — the user expects to land on the details step with all answers intact, not on Step 0. → Task 4 test `restores to the contact step`.
2. **Save fails after details (network error / 5xx)** — answers must survive; the user stays on the details step with an error and a working retry. → Task 4 test `keeps the draft when the save fails`.
3. **Old draft saved under the old flow** (contact fields inside the Step 0 draft) — restore must not crash and should prefill the details step. → Task 4 test `migrates a legacy draft`.
4. **Partner mode** — the email entered is the partner's; `validatePartnerStep` must run on the details step and "Client company name" is required. → Task 2 test `partner mode requires client company and runs partner validation`.
5. **Auto Dealer results opened before contact is given** (resume link, back button) — show the details step, not an error. → Task 11 test `report.pdf returns contact_required before contact`.

---

### Task 1: Consent constant + server helper

**Files:**
- Create: `src/lib/constants/consent.ts`
- Create: `src/lib/consent/assessment-consent.ts`
- Test: `tests/unit/assessment-consent.test.ts`

**Interfaces:**
- Produces:
  - `ASSESSMENT_CONSENT: { version: 'assessment-v1-2026-12-06'; requiredLabel: string; }` (label = the exact copy in Global Constraints)
  - `type ConsentPayload = { version: string; required: true; deadlineReminders: boolean; marketing: boolean }`
  - `parseConsentPayload(body: unknown): ConsentPayload | null` — reads `body.consent`; `null` unless `required === true` and `version` is a non-empty string; missing optional flags → `false`.
  - `recordAssessmentConsent(db: SupabaseClient, input: { email: string | null | undefined; consent: ConsentPayload; source: string; ip?: string | null }, route: string): Promise<void>` — calls existing `recordConsent` (`@/lib/persistence/identity`) once per purpose; never throws.
  - `consentRequiredResponse(): NextResponse` — the 400 in Global Constraints.

- [ ] **Step 1: Write failing tests** in `tests/unit/assessment-consent.test.ts`:
  - `parseConsentPayload` returns `null` for `{}`, `{consent:{required:false,version:'x'}}`, `{consent:{required:true}}`; returns `{version:'v',required:true,deadlineReminders:false,marketing:false}` for `{consent:{required:true,version:'v'}}`.
  - `recordAssessmentConsent` with `vi.mock('@/lib/persistence/identity')` records purposes `['terms','privacy_policy','report_delivery']` when both optional flags are false, and additionally `'deadline_reminders'`, `'marketing'` when true; each call has `source: 'dpdp'` and `policyVersion: 'v'`.
  - `recordAssessmentConsent` resolves (does not throw) when `recordConsent` rejects.
  - `consentRequiredResponse()` status 400, body `{ success: false, error: 'consent_required' }`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/assessment-consent.test.ts` — FAIL (module not found).
- [ ] **Step 3: Implement** the two files per Interfaces.
- [ ] **Step 4: Run** the test — PASS.
- [ ] **Step 5: Commit** `Add assessment consent constant and server helper`.

### Task 2: Contact details model + validation

**Files:**
- Create: `src/lib/assessments/contact-details.ts`
- Test: `tests/unit/contact-details.test.ts`

**Interfaces:**
- Consumes: `validatePartnerStep(contact?: PartnerContact)` from `@/lib/partner/partner-store`.
- Produces:
  - `type ContactDetails = { fullName: string; email: string; phone: string; companyName: string }`
  - `type ContactErrors = Partial<Record<keyof ContactDetails | 'consent' | 'partner', string>>`
  - `validateContactDetails(d: ContactDetails, opts: { isPartner: boolean; consentGiven: boolean; partnerCheck?: (c: PartnerContact) => string | null }): ContactErrors` — empty object = valid. `partnerCheck` defaults to `validatePartnerStep` and is called only when `isPartner`, with `{ name, email, phone }`.
  - `contactLabels(isPartner: boolean): Record<keyof ContactDetails, string>` — self: "Full name", "Email", "WhatsApp number", "Company name"; partner: values in Global Constraints.
  - `normalizeContact(d: ContactDetails): ContactDetails` — trims all, lower-cases email, strips spaces/`+91`/leading `0` from phone to 10 digits.

- [ ] **Step 1: Write failing tests:** valid self contact → `{}`; `fullName:'A'` → `fullName` error; `email:'x@'` → `email`; `phone:'5123456789'` → `phone`; `companyName:''` → `companyName`; `consentGiven:false` → `consent`; test named `partner mode requires client company and runs partner validation`: with `isPartner:true`, `partnerCheck` returning `'Firm name is required'` → `errors.partner === 'Firm name is required'`, and `partnerCheck` receives `{name, email, phone}`; `contactLabels(true).companyName === 'Client company name'`; `normalizeContact` turns `' +91 98765 43210 '` into `'9876543210'` and `'A@B.COM '` into `'a@b.com'`.
- [ ] **Step 2: Run** `npx vitest run tests/unit/contact-details.test.ts` — FAIL.
- [ ] **Step 3: Implement** per Interfaces (reuse the regexes from `components/assessment/company-details-form.tsx`).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `Add shared contact details validation`.

### Task 3: Shared UI blocks + analytics events

**Files:**
- Modify: `src/components/identity/ConsentCheckboxes.tsx` → export new `ConsentFields` (keep `ConsentCheckboxes` export working for `EmailGate`)
- Create: `src/components/assessment/contact-details-step.tsx`
- Create: `src/components/assessment/business-details-fields.tsx`
- Modify: `src/lib/analytics/events.ts`, `src/lib/analytics/tracking.ts`
- Test: `tests/unit/contact-step-analytics.test.ts`

**Interfaces:**
- Consumes: Task 1 `ASSESSMENT_CONSENT`, `ConsentPayload`; Task 2 `ContactDetails`, `validateContactDetails`, `contactLabels`, `normalizeContact`; `usePartnerMode()`.
- Produces:
  - `<ConsentFields value={{ required: boolean; deadlineReminders: boolean; marketing: boolean }} onChange={(v) => void} error?: string />`
  - `toConsentPayload(v: { required: boolean; deadlineReminders: boolean; marketing: boolean }): ConsentPayload | null` (exported from `contact-details-step.tsx`'s sibling `src/lib/assessments/contact-details.ts` — add it there with a test in Task 2's file)
  - `<ContactDetailsStep assessmentType={AssessmentType} questionsAnswered={number} initial?: Partial<ContactDetails> submitting: boolean submitError?: string | null onSubmit={(contact: ContactDetails, consent: ConsentPayload) => void} />` — renders heading/sub-line copy, 4 fields with `contactLabels(isPartner)`, `<ConsentFields>`, submit button "See my results"; validates with `validateContactDetails`; fires `analytics.contactStepViewed` on mount, `contactStepSubmitted` on valid submit, `contactStepAbandoned` on `pagehide` while mounted and not submitted.
  - `<BusinessDetailsFields value={{ state: string; employeeCount: string; industry: string }} onChange errors? />` — the three selects in that order.
  - `ANALYTICS_EVENTS.CONTACT_STEP_VIEWED = 'contact_step_viewed'`, `CONTACT_STEP_SUBMITTED = 'contact_step_submitted'`, `CONTACT_STEP_ABANDONED = 'contact_step_abandoned'`; `analytics.contactStepViewed / contactStepSubmitted / contactStepAbandoned(props: { assessment_type: AssessmentType; is_partner: boolean; questions_answered: number })`.

- [ ] **Step 1: Write failing test** (`contact-step-analytics.test.ts`): mock `safeCapture` path the way `tests/unit/pf-analytics.test.ts` mocks PostHog; assert `analytics.contactStepSubmitted({assessment_type:'dpdp',is_partner:false,questions_answered:12})` captures `'contact_step_submitted'` with exactly those three props. Add Task 2-file test: `toConsentPayload({required:false,...})` → `null`; `required:true` → payload with `ASSESSMENT_CONSENT.version`.
- [ ] **Step 2: Run** both tests — FAIL.
- [ ] **Step 3: Implement** events, tracking functions, `toConsentPayload`, then the three components (shadcn `Input`/`Label`/`Checkbox`/`Select`/`Button`, green primary button like Step 0 today).
- [ ] **Step 4: Run** tests — PASS; `npm run lint` and `npm run build` — zero errors.
- [ ] **Step 5: Commit** `Add shared contact step, consent fields and contact-step events`.

### Task 4: Submit + draft helpers and hooks

**Files:**
- Create: `src/lib/assessments/submit.ts` (pure) and `src/lib/assessments/use-assessment-submit.ts` (hook)
- Create: `src/lib/assessments/draft.ts` (pure) and `src/lib/assessments/use-assessment-draft.ts` (hook)
- Test: `tests/unit/assessment-submit.test.ts`, `tests/unit/assessment-draft.test.ts`

**Interfaces:**
- Consumes: `getAcquisition()`, `partnerSubmitFields(contact?)`, `onPartnerSubmitted(...)` (same arguments the pages pass today), `getLocalStorageKey`.
- Produces:
  - `submitAssessment(opts: { type: AssessmentType; endpoint: string; body: Record<string, unknown>; contact: ContactDetails; consent: ConsentPayload; fetchImpl?: typeof fetch }): Promise<{ ok: true; assessmentId: string } | { ok: false; error: string }>` — POSTs `{ ...body, ...partnerSubmitFields({name,email,phone}), consent, acquisition: getAcquisition() }`; `ok:true` when the JSON has `assessmentId` (including server `local_…` ids); `ok:false` on network error, non-2xx, or missing id. Reads `assessmentId ?? id` from the response (routes differ).
  - `useAssessmentSubmit(type, endpoint)` → `{ submit(body, contact, consent): Promise<void>; submitting: boolean; error: string | null }` — on `ok:true` calls `onPartnerSubmitted`, clears the draft, `router.push(`/results/${id}?type=${type}`)`; on `ok:false` sets `error = "We couldn't save your results. Your answers are safe — please try again."` and keeps the draft. Pages with their own results route (POSH, Auto Dealer) pass `onSaved(id)` instead of the default redirect: signature `useAssessmentSubmit(type, endpoint, opts?: { onSaved?: (id: string) => void })`.
  - `type Draft<T> = { version: 2; stage: 'step0' | 'questions' | 'contact'; data: T; contact?: Partial<ContactDetails>; savedAt: string }`
  - `readDraft<T>(raw: string | null, now?: Date): Draft<T> | null` — `null` if unparsable or older than 24 h; a legacy (no `version`) draft becomes `version: 2` with `stage` derived from the caller-supplied `legacyStage(raw)` and `contact` lifted from `fullName/email/phone/companyName` (also `contactName/contactEmail`) found anywhere in the legacy object's top level or `userDetails`/`organizationProfile`.
  - `useAssessmentDraft<T>(key: string, legacyStage: (raw: any) => Draft<T>['stage'])` → `{ draft, save(d: Omit<Draft<T>,'version'|'savedAt'>), clear() }`, `key` = each page's existing storage key.

- [ ] **Step 1: Write failing tests:**
  - submit: posts `consent` and `acquisition` and partner fields (mock `partnerSubmitFields` → `{preparedBy:{firm:'X'}}`); returns `{ok:true,assessmentId:'abc'}` for `{assessmentId:'abc'}` and for `{id:'abc'}`; returns `ok:false` when `fetchImpl` rejects; `ok:false` on status 500.
  - hook-free test named `keeps the draft when the save fails`: given `ok:false`, the exported pure `afterSubmit(result, deps)` (put it in `submit.ts`; `deps = { clearDraft, redirect, onPartnerSubmitted }`) does not call `clearDraft` or `redirect` and returns the error copy above.
  - draft: test `restores to the contact step`: `readDraft(JSON.stringify({version:2,stage:'contact',data:{a:1},savedAt:now}))` → `stage:'contact'`, `data.a === 1`; 25-hour-old draft → `null`; garbage → `null`; test `migrates a legacy draft`: `{ step: 3, userDetails: { fullName:'Asha', email:'a@b.com', phone:'9876543210', companyName:'Acme', state:'Goa' }, savedAt }` → `contact` equals those four fields and `stage` equals `legacyStage`'s answer.
- [ ] **Step 2: Run** both files — FAIL.
- [ ] **Step 3: Implement** pure modules, then thin hooks over them.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `Add shared assessment submit and draft helpers`.

### Task 5: Statutory Health

**Files:**
- Modify: `src/app/assessment/statutory-health/page.tsx`
- Modify: `src/app/api/assessment/statutory-health-submit/route.ts`
- Test: `tests/unit/statutory-health-submit.test.ts` (new, mock pattern from `tests/unit/dpdp-submit.test.ts`); update `tests/statutory-health-assessment.spec.ts`

**Interfaces:** Consumes Tasks 1–4. Route keeps `{ userDetails, responses }`; page builds `userDetails = { ...business, ...normalizeContact(contact) }`.

- [ ] **Step 1: Write failing route tests:** POST without `consent` → 400 `consent_required`, no insert; with valid consent → 200 and `recordAssessmentConsent` (mocked) called once with `source: ASSESSMENT_TYPES.STATUTORY_HEALTH` and the email.
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Route:** after body parse, `const consent = parseConsentPayload(body); if (!consent) return consentRequiredResponse()`; after the row is saved, `await recordAssessmentConsent(supabase, { email: userDetails.email, consent, source: ASSESSMENT_TYPES.STATUTORY_HEALTH, ip }, ROUTE)` (ip from `x-forwarded-for`, as `recordConsent` callers do).
- [ ] **Step 4: Page:** Step 1 = `<PreparedForClientSection>` + `<BusinessDetailsFields>`; questions use `<YesNoButtons>` and `<AssessmentProgress>`; after the last answer render `<ContactDetailsStep>` and call `useAssessmentSubmit(ASSESSMENT_TYPES.STATUTORY_HEALTH, '/api/assessment/statutory-health-submit').submit(...)`; drafts via `useAssessmentDraft` with the existing storage key. Remove the `CompanyDetailsForm` import.
- [ ] **Step 5: Update e2e spec** step order (business → questions → contact → results); `npm run lint`, `npm run build`, `npx vitest run` — green.
- [ ] **Step 6: Commit** `Move Statutory Health contact details to the end with consent`.

### Tasks 6–9: Labour Code, State-wise, Food Business, DPDP

Each is one task, same five-step shape as Task 5 (route test for 400 + consent recorded → route change → page change → e2e spec order → lint/build/vitest → commit `Move <name> contact details to the end with consent`). Only the differences:

| Task | Page | Route | Mapping of `ContactDetails` into the existing body | Extra |
|---|---|---|---|---|
| 6 Labour Code | `src/app/assessment/labour-code/page.tsx` | `labour-code-submit` | `userDetails.contactName = fullName`, `contactEmail = email`, `phone`, `companyName` | Step `0` keeps business fields only; `validatePartnerStep` call moves out of Step 0. Spec: `tests/labour-code-assessment.spec.ts`, `labour-code-simple.spec.ts`. |
| 7 State-wise | `src/app/assessment/state-wise-compliance/page.tsx` | `state-wise-submit` | `userDetails.{fullName,email,phone,companyName}` | Spec: `tests/state-wise-compliance.spec.ts`. |
| 8 Food | `src/app/assessment/food-business/page.tsx` | `food-business-submit` | `userDetails.{fullName,email,phone,companyName}` | Add `'contact'` to `type Step`; order `details → applicability → summary → questions → contact`. Spec: `tests/food-business-assessment.spec.ts`. |
| 9 DPDP | `src/app/assessment/dpdp/page.tsx` | `dpdp-submit` | `organizationProfile.{fullName,email,phone,companyName}` | Remove the partner "Client company name" field from Step 0 (now on the contact step). In `src/components/assessment/prepared-for-client-section.tsx` delete the `includeContact` prop and its fields. Update `tests/unit/dpdp-submit.test.ts`: both existing cases send valid consent; add the 400 case. Spec: `tests/dpdp-assessment.spec.ts`. |

### Task 10: POSH

**Files:** `src/app/assessment/posh/page.tsx`, `src/app/api/assessment/posh-submit/route.ts`, new `tests/unit/posh-submit-consent.test.ts`, update `tests/posh-assessment.spec.ts`, `tests/posh-back-navigation.spec.ts`.

**Interfaces:** Route keeps `companyDetails` (`fullName,email,phone,companyName,…`). Use `useAssessmentSubmit(ASSESSMENT_TYPES.POSH, '/api/assessment/posh-submit', { onSaved })` where `onSaved` sets the page's existing results state.

- [ ] **Step 1:** Route tests (400 without consent; consent recorded with `source: ASSESSMENT_TYPES.POSH`) — FAIL.
- [ ] **Step 2:** Route change as Task 5 Step 3.
- [ ] **Step 3:** Page: phase union becomes `'details' | 'applicability' | 'compliance' | 'contact' | 'results'`; `'details'` keeps business fields + partner section only; `'contact'` renders `<ContactDetailsStep>`. The `<PaymentGate>` WhatsApp prefill keeps reading the phone (now from the contact step). Back from `'contact'` returns to the last compliance question.
- [ ] **Step 4:** Add the feedback form to the paid view: render `<FeedbackForm>` from `@/components/feedback/feedback-form` below the download/email/WhatsApp block, with the props `DownloadWithFeedback` passes it.
- [ ] **Step 5:** Specs updated; lint/build/vitest green; commit `Move POSH contact details to the end with consent; add feedback form`.

### Task 11: Auto Dealer

**Files:**
- Modify: `src/app/assessment/auto-dealer/page.tsx` (Step 0 loses contact fields)
- Modify: `src/app/api/assessment/auto-dealer/start/route.ts` (contact optional)
- Create: `src/app/api/assessment/auto-dealer/contact/route.ts`
- Modify: `src/app/api/assessment/auto-dealer/[id]/report.pdf/route.ts`
- Modify: `src/app/assessment/auto-dealer/results/[id]/page.tsx` (remove the inline `EmailGate` + `emailVerified` gate; add contact step; add `<FeedbackForm>` to the paid view)
- Test: `tests/unit/auto-dealer-contact.test.ts`; update `tests/auto-dealer.spec.ts`

**Interfaces:**
- `/start` accepts a body without `fullName/email/phone/companyName`; inserts `user_email: null`, `full_name: null`, `phone: null`, `company_name: null`, `email_verified: false`; `resolveContactAndOrg` is called with `{ industry: 'Automotive dealership' }` only (it no-ops without an email).
- `POST /api/assessment/auto-dealer/contact` body `{ assessmentId: string; contact: ContactDetails; consent: ConsentPayload; preparedBy?: … }` → validates with `validateContactDetails` (400 `invalid_contact` + field errors), `parseConsentPayload` (400 `consent_required`); updates `auto_dealer_assessments` `user_email` (lower-cased), `full_name`, `phone`, `company_name` + `...identity.columns` from `resolveContactAndOrg(…, { asPartner, preparerId })` using `resolvePartnerSubmission`; then `recordAssessmentConsent(source: ASSESSMENT_TYPES.AUTO_DEALER)`. 404 if the id doesn't exist; 409 `contact_already_set` if `user_email` is already set to a **different** email (same email = idempotent 200). Returns `{ success: true }`.
- `report.pdf` route: replace the `!a.email_verified` 403 with `!a.user_email` → 403 `{ error: 'contact_required' }`; the reference-data fetch condition becomes `autoDealerPaid` alone. Results page: on `contact_required` render `<ContactDetailsStep assessmentType={ASSESSMENT_TYPES.AUTO_DEALER} …>` which POSTs `/contact` then reloads results; otherwise straight to `<AssessmentSummary>` / paid view.

- [ ] **Step 1: Write failing tests:** `/contact` → 400 without consent; 400 with phone `'123'`; 200 and update called with lower-cased email; 409 for a different existing email; 200 idempotent for the same email; consent recorded with `source: ASSESSMENT_TYPES.AUTO_DEALER`. Test `report.pdf returns contact_required before contact`: row with `user_email: null` → 403 `{ error: 'contact_required' }`; row with email and `email_verified: false` → 200 JSON (OTP no longer gates).
- [ ] **Step 2: Run** — FAIL.
- [ ] **Step 3: Implement** `/start`, `/contact`, `report.pdf` changes.
- [ ] **Step 4: Implement** page changes (Step 0 + results page; delete the inline `EmailGate` function and its OTP fetches from the results page only — `/api/auth/otp/*` stay, other code uses them).
- [ ] **Step 5:** Update `tests/auto-dealer.spec.ts` (no OTP step; contact step after phase 6); lint/build/vitest green.
- [ ] **Step 6: Commit** `Collect Auto Dealer contact after phase 6 and drop its email code check`.

### Task 12: Penalty calculator consent + typed events

**Files:** `src/app/calculators/compliance-penalty-calculator/components/EmailGate.tsx`, `PenaltyCalculatorClient.tsx`, `components/TopRisksList.tsx`, `src/app/api/calculators/penalty-report/route.ts`, `src/lib/analytics/events.ts`, `tracking.ts`; test `tests/unit/penalty-report-consent.test.ts`; update `tests/penalty-calculator.spec.ts`.

**Interfaces:** Email box gains `<ConsentFields>`; body adds `consent: ConsentPayload`. Route: missing consent → 400 `consent_required` (before sending email); after the send, `recordAssessmentConsent(source: 'penalty_calculator')`. New events `PENALTY_CALCULATOR_VIEWED='penalty_calculator_viewed'`, `PENALTY_CALCULATOR_COMPLETED='penalty_calculator_completed'`, `PENALTY_PDF_REQUESTED='penalty_pdf_requested'`, `PENALTY_ASSESSMENT_CTA_CLICKED='penalty_assessment_cta_clicked'` (same names, so PostHog history continues) with `analytics.penalty*` wrappers; the `email_domain` prop is dropped (PII-adjacent).

- [ ] **Step 1:** Route test (400 without consent, Resend not called; consent recorded on success) — FAIL.
- [ ] **Step 2:** Implement route + UI + events; replace the four `trackEvent('penalty_…')` calls.
- [ ] **Step 3:** Spec updated (tick the required box); lint/build/vitest green.
- [ ] **Step 4: Commit** `Take consent on the penalty calculator email and use typed events`.

### Task 12b: Consent at checkout when the details step was skipped

Covers spec §3.3: rows saved before this launch (e.g. old DPDP rows with no email) reach `<PaymentGate>` with no consent on record.

**Files:** `src/components/results/payment-gate.tsx`, `src/app/api/payment/create-order/route.ts`, `src/app/api/payment/redeem-waiver/route.ts`; test `tests/unit/payment-consent.test.ts` (mock pattern from `tests/unit/payment-routes.test.ts`).

**Interfaces:** `<PaymentGate>` renders `<ConsentFields>` and blocks checkout until the required box is ticked **only when `defaultEmail` is absent** (new-flow rows always pass it). It then sends `consent: ConsentPayload` in the create-order and redeem-waiver bodies. Both routes: when `parseConsentPayload(body)` is non-null, `recordAssessmentConsent(source: assessmentType)`; when null they behave exactly as today (no 400 — new-flow rows already recorded consent).

- [ ] **Step 1:** Tests: create-order with consent → `recordAssessmentConsent` called with `source` = the body's `assessmentType`; without consent → 200 path unchanged and not called. Same two for redeem-waiver. — FAIL.
- [ ] **Step 2:** Implement; lint/build/vitest green.
- [ ] **Step 3: Commit** `Take consent at checkout when no contact step preceded it`.

### Task 13: Remove the old form, update docs, full verification

**Files:** delete `src/components/assessment/company-details-form.tsx`; modify `CLAUDE.md`, `ASSESSMENT_BASELINE_STANDARD.md`.

- [ ] **Step 1:** `grep -rn "company-details-form\|includeContact" src` → no hits. Add `src/components/assessment/company-details-form.tsx` to the CLAUDE.md §12 historical list, then delete the file.
- [ ] **Step 2:** CLAUDE.md §11: replace "Step 0 — Company Details Form (7 fields)" with: Step 0 = business details (`state → employeeCount → industry` + type-specific screening) + partner section; contact via `<ContactDetailsStep>` after the last question, before the summary, for all 7; consent rule + purposes; shared blocks list (`ContactDetailsStep`, `ConsentFields`, `BusinessDetailsFields`, `YesNoButtons`, `AssessmentProgress`, `useAssessmentSubmit`, `useAssessmentDraft`). Delete the DPDP exception paragraph; keep one line: "Calculators (incl. Gratuity) never gate results behind contact details." `<FeedbackForm>` now on all 7 paid views. §14: remove "OTP-based email verification" from the divergences; note `/start` without contact, `/contact` route, `email_verified` no longer gates. Update footer "Last updated".
- [ ] **Step 3:** Mirror the same rules in `ASSESSMENT_BASELINE_STANDARD.md`.
- [ ] **Step 4:** Run `npm run lint`, `npm run build`, `npx vitest run` — all green; run the 7 assessment Playwright specs + `penalty-calculator.spec.ts` if a dev server with Supabase env is available, else state they were not run.
- [ ] **Step 5: Commit** `Retire CompanyDetailsForm and document the assessment baseline`.
