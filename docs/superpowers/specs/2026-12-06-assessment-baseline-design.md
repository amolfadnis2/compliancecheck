# Assessment & Calculator Baseline — Design

Date: 2026-12-06 · Status: approved 2026-12-06 · Scope of this doc: **Project 1** in full; Projects 2 and 3 recorded as decided direction (each gets its own design before building).

## 1. Why

Every tool on the site grew its own copy of the same features. The PF calculator has share links, WhatsApp, save-to-account and a consented email capture; the paid assessments have none of that before payment, and six of seven ask for name/email/phone/company before showing a single question while DPDP asks for none. There are 3 share implementations, 5 email-capture implementations, and only 1 of 6 contact-collecting assessments uses the shared `CompanyDetailsForm`. Two shared components (`yes-no-buttons.tsx`, `assessment-progress.tsx`) exist with zero importers.

Goal: one baseline every tool meets, built from shared code, so a new feature lands once and appears everywhere.

## 2. The baseline (all decisions, by project)

### Decided by the owner
| # | Decision |
|---|---|
| D1 | **The 7 paid assessments collect contact details last**: after the final question, before the free summary. Same rule for all 7, DPDP included. |
| D2 | **Calculators stay signup-free.** No contact gate before results. |
| D3 | **Consent is taken wherever we take an email.** |
| D4 | **The free summary is shareable.** The link shows the full summary (company, score, gaps, peers) on a signed, private, 30-day link. The recipient sees "Check your own business", not checkout. No LinkedIn on assessment shares (WhatsApp, Copy link, Email only). |
| D5 | **Save to account for everything**, via passwordless sign-in (email + 6-digit code, reusing the existing Supabase OTP). A *My reports* page lists every assessment under that email and saved calculations. Half-built password pages are removed. |
| D6 | **Shared building blocks** (not a single config-driven engine). Each assessment keeps its own questions and scoring. |
| D8 | **Auto Dealer drops its email-code (OTP) check**, matching the other 6. |
| D7 | **Order:** Project 1 (building blocks + details-last + consent) → Project 2 (sharing) → Project 3 (accounts + *My reports*). |

### Project 2 direction (sharing) — own design later
- One signed-link system with a `kind` (`summary` | `report`), extending `src/lib/report/share-token.ts`; one `<ShareBar>` component used on summaries, paid reports and calculators.
- Calculators share by putting inputs in the URL (PF's `decodeState` pattern) — no server, keeps CTC's "nothing is sent to us" promise. PF's short-slug links may stay as an option.
- Calculators get WhatsApp, LinkedIn, Copy link.

### Project 3 direction (accounts) — own design later
- Sign-in = email + code (`src/lib/identity/verify-otp.ts`). *My reports* matches assessments by confirmed email (as `/api/me/export` already does).
- One `saved_calculations` table (type + inputs JSON) replaces `pf_calc_saved`. Owner-scoped RLS + narrow `authenticated` grant per CLAUDE.md §8.
- Delete `(auth)/register`, `login` password flows, `forgot-password`, `reset-password` once the new sign-in ships (add to the §12 dead-code list first).

## 3. Project 1 — what gets built

### 3.1 New assessment flow (all 7)

```
Step 0  Business details only           (+ partner tick box & firm details)
  ↓
Questions (unchanged)
  ↓
NEW  "Your results are ready"           name · email · WhatsApp · company · consent
  ↓      (assessment is saved to the database here)
Free summary  <AssessmentSummary>        (share bar arrives in Project 2)
  ↓
<PaymentGate>                           email + phone prefilled from the details step
  ↓
Paid report                              PDF · email · WhatsApp · feedback form
```

**Step 0 keeps** only what changes which questions appear or how they're scored: `state`, `employeeCount`, `industry`, plus each assessment's own screening inputs (DPDP's revenue + 4 yes/no; POSH/Auto Dealer applicability stay where they are). Field order for what remains: `state → employeeCount → industry → (type-specific)`.

**The details step** (`<ContactDetailsStep>`) collects, in order: `fullName → email → phone → companyName`, then consent. Same validation as today's `CompanyDetailsForm` (name ≥2, valid email, Indian mobile `[6-9]\d{9}`, company ≥2). Phone stays **required**, as today (my call — keeps the existing 7-field data shape; revisit with Project 1's funnel data).

Copy: heading "Your results are ready", one line "Where should we save your report?". A small score teaser is **not** shown before the form (my call: the summary is the reward; showing the score first lowers completion of the form).

### 3.2 Partner mode
- The tick box and the firm block (firm name, designation, logo, attestation) stay at **Step 0** inside `<PreparedForClientSection>`, so the report is branded from the start and the partner sets it up once (my call).
- `<PreparedForClientSection includeContact>` (DPDP today) loses its contact fields — contact always comes from the details step.
- On the details step, partner mode relabels exactly as Step 0 does today: name/email/phone become "Your name / Your email / Your WhatsApp" (the partner's), company becomes "Client company name". `validatePartnerStep(contact)` moves from Step 0 to the details step's submit.

### 3.3 Consent
- `<ConsentFields>` (extends `components/identity/ConsentCheckboxes.tsx`) gains one **required** checkbox: "I agree to the Terms and Privacy Policy and to ComplianceCheck storing these details to prepare and deliver my report" (links to `/terms`, `/privacy`). Optional boxes stay: deadline reminders, product updates.
- Server side, every submit route calls `recordConsent` for each granted purpose: `terms`, `privacy_policy`, `report_delivery` (required box) and `deadline_reminders` / `marketing` (optional boxes). `source` = assessment type. Policy version from one new constant, `ASSESSMENT_CONSENT` (`version` + item text) in `@/lib/constants/consent`, shaped like PF's `PF_LEAD_CONSENT` but separate — PF's wording is PF-specific (my call).
- No schema change: all purposes already exist in the `consents` CHECK.
- Also in Project 1: the Penalty calculator's email box gets `<ConsentFields>` + `recordConsent` (D3). `PaymentGate` relies on the details step's consent; when reached without it (Auto Dealer legacy, direct links) it shows `<ConsentFields>` itself.

### 3.4 Shared building blocks (new or newly adopted)

| Block | Where | Replaces |
|---|---|---|
| `<ContactDetailsStep>` | `components/assessment/contact-details-step.tsx` | 6 hand-built Step 0 contact blocks + `CompanyDetailsForm`'s contact half |
| `<BusinessDetailsFields>` | `components/assessment/business-details-fields.tsx` | the state/size/industry selects in each Step 0 |
| `<ConsentFields>` | `components/identity/` (extends `ConsentCheckboxes`) | ad-hoc consent copies |
| `<YesNoButtons>` | existing `components/assessment/yes-no-buttons.tsx` | inline Yes/No in each page (already meets §11 colours and icons) |
| `<AssessmentProgress>` | existing `components/assessment/assessment-progress.tsx` | inline `<Progress>` (already `h-3`, aria-label, `[&>div]:bg-green-600`) |
| `useAssessmentSubmit(type)` | `lib/assessments/use-assessment-submit.ts` | each page's submit: POST, `acquisition: getAcquisition()`, `partnerSubmitFields`, `local_` fallback to localStorage, `onPartnerSubmitted`, redirect to `/results/[id]` |
| `useAssessmentDraft(type)` | `lib/assessments/use-assessment-draft.ts` | each page's localStorage draft save/restore |

`CompanyDetailsForm` is retired once Statutory Health moves over (add to §12 list, then delete).

Auto-advance (800 ms; Auto Dealer 600 ms) stays as-is in each page.

### 3.5 Per-assessment changes

| Assessment | Change |
|---|---|
| Statutory Health, Labour Code, State-wise, Food | Remove contact fields from Step 0; insert details step before submit; adopt shared blocks. Submit already happens at the end, so the route contract is unchanged apart from consent fields. |
| DPDP | Insert details step. `dpdp-submit` now receives contact details (route already accepts them as optional). Remove the `includeContact` partner fields. The CLAUDE.md "DPDP exception" and its open question (non-payers leave no email) are closed. |
| POSH | Its `'details'` phase loses contact fields; add a `'contact'` phase between `'compliance'` and `'results'`. |
| Auto Dealer | `/start` creates the row **before** the questions (multi-phase, saved per phase), so it can no longer require contact details. `/start` accepts no contact (identity falls back as other routes do); a new `POST /api/assessment/auto-dealer/contact` writes name/email/phone/company + consent onto the row (and refreshes contact/org identity) after phase 6, before the results page. Its email-code (OTP) gate on the results page is **removed** (owner decision D8): after `/contact` the user goes straight to the shared summary → `<PaymentGate>`, like the other 6. |

### 3.6 Server rules for every route touched
Unchanged CLAUDE.md §11 persistence rules (try/catch, `local_` fallback, `captureServerException`, `upsertLegacyUser`, spread order `partner.columns → identity.columns → submissionMeta`, `recordFromRow`). Added: `recordConsent` per granted purpose. Server-side validation of the required consent: a submit without `consent.required === true` returns 400 (it is a client bug, never a user state).

### 3.7 Analytics
Typed events in `ANALYTICS_EVENTS` + `analytics.*` (CLAUDE.md §10): `contact_step_viewed`, `contact_step_submitted`, `contact_step_abandoned` (page hide while on the step). Props: `assessment_type`, `is_partner`, `questions_answered`. No PII. Penalty's raw `trackEvent('penalty_…')` strings move to typed events while that file is open.

**Success measure:** for each assessment, *started → summary viewed* rate and *summary viewed with email* (now 100%) for 30 days after launch vs the 30 days before. DPDP's pre-July/post-July numbers are the comparison for "does asking later help".

### 3.8 Docs to update in the same change
- `CLAUDE.md` §11: new Step 0 rule (business details only), details-last rule for all 7, remove the DPDP exception paragraph (keep the Gratuity line: calculators are signup-free), consent rule, the shared blocks list.
- `ASSESSMENT_BASELINE_STANDARD.md`: same.
- §14 Auto Dealer: `/start` without contact, new `/contact` route, OTP gate removed.

## 4. Approaches considered

| Approach | Trade-off | Outcome |
|---|---|---|
| **A. Shared building blocks** | Pages keep their own questions/scoring; migrate one at a time; respects Auto Dealer's intended differences. Some per-page code remains. | **Chosen** |
| B. One config-driven assessment engine | Most consistent, least code long-term; but rewrites POSH (1.9k lines) and Auto Dealer phases at once, high regression risk, conflicts with §14. | Rejected |
| C. Patch each page in place | Fastest for this change, but leaves 6 copies to drift again — the problem we're fixing. | Rejected |

Contact timing: **details last (before summary)** chosen over details first (captures mid-way drop-offs for reminders, but friction before any value — the reason DPDP moved in July).

## 5. Goals / non-goals / anti-goals

- **Goals:** one flow for all 7; every completer leaves a consented email; no duplicated contact/consent/submit code; docs match the code.
- **Non-goals (this project):** share links (Project 2), accounts / *My reports* (Project 3), changing questions, scoring, prices or the PDF.
- **Anti-goals:** losing a completed assessment because the details step failed (the answers must survive in localStorage until the save succeeds); any calculator gaining a gate; changing `SCORING_VERSIONS` (no scorer numbers change — confirm `tests/unit/scoring-versions.test.ts` stays green).

## 6. Resolved questions

- Auto Dealer's email code: **dropped** (D8). CLAUDE.md §14 updated to remove OTP from its list of intentional divergences; `email_verified` column is left in place (no schema change) and no longer gates anything.

## 7. Left to the builder
- Migration order across the 7 pages (suggest Statutory Health first — it already uses a shared form — then Labour Code, State-wise, Food, DPDP, POSH, Auto Dealer).
- Exact component props, test layout (vitest for hooks/validation; existing Playwright specs updated for the new step order).
