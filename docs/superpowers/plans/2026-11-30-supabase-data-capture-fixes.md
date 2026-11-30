# Prompt: Supabase data-capture fixes (one PR, one build, one commit per fix)

> Paste everything below the line into a new Claude Code session on this repo.
> Source: the Supabase data-capture review of 2026-11-30 (live project `jnzxzqfstfttjnimruje`).

---

You are fixing the Supabase data layer of ComplianceCheck so it is safe today and ready for the GTM roadmap (CA/CS partner network, ComplianceCheck Score benchmarks by industry/size/state, bundles, Compliance Workspace with remediation tracking). Read `CLAUDE.md` first; every rule there applies (lazy-init clients, `??` not `||`, typed analytics, no PII in PostHog, lint + build gate, RLS rules — §8 and the `assessment_entitlements` exception).

## Ground rules for this job

1. **One branch, one PR, one Netlify build.** Work on a single feature branch (use the session's assigned branch; do not push to `master`). Open one draft PR at the end.
2. **One fix = one commit.** Do the steps below strictly in order. After each step: `npm run lint`, `npm run build`, `npx vitest run` must all pass before you commit. Commit message: imperative, one line, naming the step (e.g. `Step 3: Surface submit-route insert errors`).
3. **Expand, don't contract.** Every migration in this build must be **additive and backward-compatible**: the currently deployed code must keep working after the migration is applied and before the new code deploys. No `DROP TABLE`, no column drops, no renames. Anything destructive goes into the "Deferred contract build" list at the end of the PR description instead.
4. **Migrations:** one file per step in `supabase/migrations/` with a timestamp `20261130xxxxxx_<name>.sql`, idempotent (`IF NOT EXISTS`, `DROP POLICY IF EXISTS`, etc.), with a rollback comment block at the bottom. **Do not apply anything to production yourself.** Test each migration on a Supabase development branch (`create_branch` via the Supabase MCP) or a local `supabase start` if Docker is available; if neither is possible, stop and ask me. Production is applied by me, in file order, after I approve the PR.
5. **Never silently swallow a DB error again.** Every caught Supabase error in a route goes to `captureServerException(error, { route, ...non-PII ids })` from `@/lib/analytics/server`, while the user-facing fallback behaviour stays as it is today.
6. If anything below conflicts with what you find in the code or live schema, or a step turns out larger than described, **stop and ask** rather than improvising (CLAUDE.md "Ask, don't assume").

## Facts already established (do not re-derive)

- Live project id: `jnzxzqfstfttjnimruje`. Production records only 14 migrations; the repo has 23. They have drifted.
- Live-only objects not in the repo: table `expert_call_requests` (no code references it), `assessment_entitlements` statuses `refund_requested` / `refunded` + columns `refund_requested_at`, `refunded_at`, migration `pf_calculator_extensions`.
- Live `assessments`: `user_id` is NOT NULL, `assessment_type` is the `product_type` **enum** *and* has a CHECK constraint; there is **no** `company_details` column. Neither `posh` nor `auto_dealer` is in that enum.
- Live `companies`: `employee_count` and `industry_type` are still enums (`1-10…`, `it…`); `20260614000001` was never applied. The UI sends `10-19` / `Information Technology` (see `@/lib/constants/india`), so **every company insert has failed — 0 rows ever.**
- `cron.job` is empty: the `pf-calc-purge-expired` job from `20261022000000_pf_calculator.sql` was never scheduled.
- Role `anon` holds INSERT/UPDATE/DELETE grants on **every** public table (incl. `promo_codes`, `assessment_entitlements`, `report_preparers`). Open `WITH CHECK (true)` INSERT policies exist on `users`, `companies`, `posh_assessments`, `auto_dealer_assessments`, `otp_attempts`, `suggestions`, `feedback`, `expert_call_requests`. **All of those tables are written only by service-role API routes.** Browser/authenticated writes that must keep working: `consent_logs` insert from `src/app/(auth)/register/page.tsx`, `events` insert (own user_id), `profiles` update (own row), `pf_calc_saved` insert/select/delete (own rows), read-only reference tables (`statutory_params`, `epf_interest_rates`, `state_pt_slabs`, `state_s_and_e`, `gst_rates_by_hsn`) and RPC `get_pf_share`.
- **OTP bypass:** `/api/auth/otp/verify` trusts the newest unused `action='request'` row for email + assessment_id. With the public anon key anyone can insert such a row with their own `otp_hash`, then "verify" any email. `auto_dealer_assessments` also accepts anon inserts with `email_verified = true`.
- Policies named "…own assessments / payments / companies" are `FOR ALL` (so an authenticated owner can UPDATE/DELETE their own scored row). `feedback` has a pointless `auth.role() = 'service_role'` policy.
- Advisors: `update_updated_at`, `set_updated_at`, `update_auto_dealer_updated_at` have mutable `search_path`; trigger functions `handle_new_user` / `handle_user_email_verified` are executable by `anon`/`authenticated` via RPC.
- Identity is fragmented: email lives in `users` (unique, **case-sensitive** text), `profiles`, `leads`, `report_preparers`, and inline on `posh_assessments`, `auto_dealer_assessments`, `assessment_entitlements`, `suggestions`, `expert_call_requests`, `feedback`. Failed lookups fall back to sentinel user `00000000-0000-0000-0000-000000000000` (30 rows). Existing `users` rows are never updated with newer details. `responses.userDetails` JSON holds name/email/phone.
- Data volume is tiny (~90 `assessments` rows, 1 auto-dealer row, 0 POSH, 0 entitlements), so backfills are cheap.
- Unexplained: no DB-backed POSH / food_business / state_wise rows ever, no statutory/DPDP/labour rows since 2026-09-29, 0 entitlements since payment went live 2026-10-27.

---

## Step 0 — Pre-flight (no commit unless files change)

- Compare PostHog `assessment_completed` (by `assessment_type`, since 2026-09-01) with DB row counts per type. Report to me whether rows are being lost or there was simply no traffic. Do not proceed past Step 3 without telling me the answer.
- Confirm the Supabase dev-branch (or local) route for testing migrations.

## Step 1 — Baseline the schema and reconcile drift

- `supabase db pull` (or `generate_typescript_types` + `pg_dump --schema-only` via MCP if the CLI cannot reach the DB) → commit the live schema as `20261130000000_baseline_live_schema.sql`, clearly commented as "documentation of production state at 2026-11-30, no-op on prod".
- Add repo migrations for the live-only objects (`expert_call_requests`, refund statuses/columns) so a fresh database matches production. Mark them idempotent.
- Add `docs/supabase-migration-drift-2026-11-30.md` listing which repo migrations were never applied to prod and how each is resolved by later steps.
- Regenerate Supabase TypeScript types if the repo uses them.

## Step 2 — Lock down grants, policies and functions (security)

One migration:
- `REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON ALL TABLES IN SCHEMA public FROM anon;` then re-grant only what the allowed browser writes above need (to `authenticated`, scoped by RLS). Also `ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ... FROM anon` so new tables start closed.
- `REVOKE SELECT` from `anon` on every table except the five reference tables (fixes the GraphQL exposure lints).
- Drop the open INSERT policies listed above (`otp_anon_insert`, `ada_anon_insert`, `Anyone can insert posh assessments`, `Anyone can insert suggestions`, `Allow anonymous feedback inserts`, `Allow anonymous inserts` on `expert_call_requests`, `Allow user inserts via service role`, `Allow company inserts via service role`) and the `feedback` "Service role full access" policy.
- Replace the `FOR ALL` owner policies on `assessments`, `payments`, `companies` with `FOR SELECT` only.
- `ALTER FUNCTION … SET search_path = ''` (qualify table names inside) for the 3 trigger functions; `REVOKE EXECUTE ON FUNCTION public.handle_new_user(), public.handle_user_email_verified() FROM anon, authenticated, public`.
- Code: in `/api/auth/otp/verify`, additionally require the matching row's `expires_at > now()` and `attempt_count < max` (check what exists), and in `auto-dealer/start` never accept `email_verified` from the body.
- **Update CLAUDE.md §8**: anonymous writes go through service-role API routes; new tables get *no* anon policies or grants. Keep the `assessment_entitlements` note.
- Tell me (in the PR description) to enable "Leaked password protection" in the Supabase dashboard — it is not SQL.
- Test on the dev branch: every submit route, OTP request/verify, register page consent insert, PF calculator save/share, results pages.

## Step 3 — Stop silent data loss in submit routes

- Migration: `ALTER TABLE companies ALTER COLUMN employee_count TYPE text USING employee_count::text, ALTER COLUMN industry_type TYPE text USING industry_type::text` (and `entity_type` if needed).
- In all 7 assessment submit routes + `ctc-submit` + `gratuity-submit` + feedback/suggestions routes: log every Supabase error via `captureServerException` (route name + assessment type only). Keep the existing `local_`/`temp_` fallbacks.
- Normalise email with `trim().toLowerCase()` before every lookup/insert. When a `users` row already exists, **update** its phone / company / state / size / industry with the latest submission.
- Add a vitest for the shared normalisation helper.

## Step 4 — Schedule retention jobs

- Migration scheduling `pf-calc-purge-expired` (guard with `IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = …)`).
- Add `otp-attempts-purge` (delete rows older than 30 days). Document both jobs in CLAUDE.md.

## Step 5 — One identity: `contacts`, `organizations`, `consents`

Additive migration:
- `contacts` (id, `email citext unique not null`, phone in `91XXXXXXXXXX` form, full_name, created_at, updated_at, last_seen_at, deletion_requested_at).
- `organizations` (id, name, state, size_band, industry — **text with lookup tables** `ref_size_bands`, `ref_industries` seeded from `@/lib/constants/india`; created_by_contact_id, created_at, updated_at). Keep it simple: one org per (contact, lower(name)) — match on that, else create.
- `org_members` (org_id, contact_id, role in `owner|partner|hr|other`, unique pair).
- `consents` (contact_id, purpose, policy_version, granted_at, withdrawn_at, source, ip_hash).
- Nullable `contact_id`, `organization_id` columns on `assessments`, `posh_assessments`, `auto_dealer_assessments`, `assessment_entitlements`, `leads`, `feedback`, `suggestions`, `expert_call_requests`; `contact_id` on `report_preparers`.
- All service-role only (RLS on, no policies).
- Code: one server helper `src/lib/persistence/identity.ts` → `resolveContactAndOrg(supabase, details, { asPartner })` used by **every** submit route (partner mode: contact = partner, org = client, role `partner`). Keep writing the legacy `users`/`companies` columns too (dual-write) so nothing that reads them breaks.
- Write a `consents` row wherever consent is captured today (registration, PF lead form, payment gate if it has a consent tick).
- Backfill migration: create contacts/orgs from existing `users`, `assessments.responses.userDetails`, `posh_assessments`, `auto_dealer_assessments`, `leads`, `report_preparers`, `assessment_entitlements.email`; link rows. Re-home the 30 sentinel-user assessments where `responses.userDetails.email` exists.
- Make `/api/me/delete` and `/api/me/export` cover contacts and every table carrying `contact_id`.

## Step 6 — Versioning and acquisition on every assessment

- Additive columns on all three assessment tables: `question_set_version text`, `scoring_version text`, `acquisition jsonb` (utm_source/medium/campaign/term/content, referrer host, landing path, `?partner=1` flag — **no PII**), `channel text` (`organic|paid_search|partner|direct|social|email|other`).
- `question_set_version` = the type's `ASSESSMENT_LAST_REVIEWED` date; `scoring_version` = a new exported constant per scorer (start at `'1'`), bumped whenever scoring logic changes — add a vitest that fails if the scorer's snapshot changes without a bump.
- Client: capture UTM/referrer/landing on first page view into sessionStorage (try/catch), send with every submit body; server validates/whitelists keys.
- Peer averages (`withPeerAverages` / `/api/benchmarks`) must only compare rows with the same `question_set_version` (fall back to all if too few, and say so in code comments).

## Step 7 — Analysable answers and findings

- `assessment_answers` (assessment_ref uuid, assessment_table text, question_id, answer text, question_set_version) — no PII, indexed on (question_id, answer).
- `findings` (id, assessment_ref, assessment_table, organization_id, question_id, severity, status `open|in_progress|fixed|not_applicable` default `open`, owner_contact_id, due_date, evidence_url, created_at, updated_at) — the Workspace seed.
- Write both at submit time for all 8 types (from the existing scoring output — non-compliant scorable questions become findings). JSON columns stay as they are (dual-write).
- Backfill from existing rows. Strip `userDetails` PII out of *new* `responses` JSON only if nothing reads it — check readers first, otherwise leave it and list it under deferred.

## Step 8 — Assessment types as data, not enum + CHECK

- `ref_assessment_types` (code primary key, display_name, is_paid, table_name) seeded from `ASSESSMENT_TYPES` incl. `posh` and `auto_dealer`.
- On `assessments`: convert `assessment_type` from the `product_type` enum to `text` (`USING assessment_type::text`), drop the CHECK, add FK to `ref_assessment_types(code)`. Add the same FK to `assessment_entitlements.assessment_type`, `expert_call_requests`, `feedback`.
- Vitest: every value of `ASSESSMENT_TYPES` exists in the seed migration.

## Step 9 — Commerce ready for bundles, partners and subscriptions

- `orders` (id, contact_id, organization_id, preparer_id, status, amount_paise, gst_paise, currency, razorpay_order_id, razorpay_payment_id, promo_code, invoice_number unique, created_at, paid_at, refunded_at) and `order_items` (order_id, assessment_type, assessment_ref, unit_price_paise).
- Invoice numbers from a Postgres sequence formatted per FY (e.g. `CC/2026-27/000123`) — confirm the format with me before committing.
- `assessment_entitlements.order_id` (nullable FK). `create-order`, `verify`, `webhook`, `redeem-waiver` write the order + item alongside the entitlement in the same request; entitlement remains the paywall source of truth. Idempotency on `razorpay_order_id`.
- Do **not** touch the user-visible checkout or prices.

## Step 10 — POSH and Auto Dealer: unify for analytics, not for reads

CLAUDE.md §13/§14 say keep these tables separate. In this build:
- Give `posh_assessments` and `auto_dealer_assessments` the same new columns (already added in Steps 5–6) and populate answers/findings (Step 7).
- Create view `all_assessments` (security_invoker, service-role only) with a common shape across the three tables, for admin stats and benchmarks. Point `/api/admin/stats` at it.
- Do not move reads or writes off the legacy tables. Record the full fold as a deferred decision.

## Step 11 — Docs and final PR

- Update CLAUDE.md: §8 (grants/policies), §9 (new lookup tables), §11 "Database Persistence" (use `resolveContactAndOrg`, write versions/acquisition/answers/findings, log errors), §13/§14 (new columns + view), new section on `contacts`/`organizations`/`consents`/`orders`, retention jobs. Bump the "Last updated" line.
- Open **one draft PR** containing all step commits. PR description must include:
  1. Per-step summary + how it was tested on the dev branch.
  2. **Production apply order**: the migration files in order, to be applied *before* merging (all are backward-compatible with the currently deployed code), plus the backfill migrations.
  3. Manual dashboard actions (leaked-password protection).
  4. **Deferred contract build** (not in this PR): drop `payments`, `companies`, legacy `users` dual-writes, sentinel user, `expert_call_requests` if still unused, `assessments.status` enum, PII in `responses.userDetails`, `state_pt_slabs` / `state_s_and_e` / `gst_rates_by_hsn` if still unread; fold POSH/Auto Dealer into `assessments`; make `contact_id` NOT NULL.
  5. The Step 0 finding (lost data vs no traffic).
- Run the Supabase security and performance advisors on the dev branch at the end and paste the remaining findings into the PR.
