# Supabase migration drift — 2026-11-30

Production project `jnzxzqfstfttjnimruje` and `supabase/migrations/` had drifted apart.
From this date the source of truth for a fresh database is:

1. `supabase/baseline/20261130_live_schema.sql` — production's public schema as it actually is (rebuilt from the live catalog), then
2. every `supabase/migrations/2026113*` file onward, in order.

Files in `supabase/migrations/` dated **before** 2026-11-30 are kept as history only. Do not replay them on a new database.

Local check: `PGHOST=/tmp PGPORT=5499 PGUSER=postgres supabase/tests/run.sh` (loads a Supabase shim, the baseline, every new migration twice to prove it is idempotent, then the `*.test.sql` files).

## Production's recorded migration history (14)

`auto_dealer_assessment`, `create_suggestions_table`, `add_food_business_assessment_type`, `create_posh_assessments_table`, `fix_posh_rls_select`, `fix_posh_assessment_type`, `add_refund_status_to_entitlements`, `create_expert_call_requests`, `pf_calculator_extensions`, `pf_calculator`, `partner_mode`, `lock_down_assessment_entitlements`, `allow_state_wise_food_business_assessments`, `add_phone_to_assessment_entitlements`.

## Repo migration vs production

| Repo file | State in production | Resolved by |
|---|---|---|
| `001_initial_schema.sql` … `006_add_calculator_types.sql` | Applied by hand long ago, with differences: `assessments.assessment_type` is the `product_type` **enum** (plus a CHECK), `assessments.user_id` / `companies.user_id` / `payments.user_id` are NOT NULL, `assessments.company_details` does not exist, `companies.*` use enums | Baseline documents reality; Step 3 / Step 8 migrations |
| `20260126065437_add_posh_assessment_type.sql` | No `assessment_type` enum exists, so this was a no-op; `posh` is not a valid `assessments` type | Step 8 (`ref_assessment_types`) |
| `20260429000000_phase1_identity_foundation.sql` | Applied (`profiles`, `events`, triggers present) but not recorded | Baseline |
| `20260609000001_create_assessment_entitlements.sql`, `20260609000002_create_promo_codes.sql` | Applied, not recorded | Baseline |
| `20260612000001`, `20260612000002` | Applied | — |
| `20260614000001_fix_companies_employee_count.sql` | **Never applied** — `companies.employee_count` / `industry_type` are still enums, so **every `companies` insert has failed (0 rows ever)** | Step 3 migration |
| `20261022000000_pf_calculator.sql` | Applied **except** the `cron.schedule(...)` call: `cron.job` is empty, PF sessions/shares are never purged | Step 4 migration |
| `20261027000000`, `20261027000001`, `20261028000000`, `20261101000000` | Applied (recorded under later timestamps) | — |

## Live-only objects (were not in the repo)

- Table `public.expert_call_requests` (no code reads or writes it as of this date).
- `assessment_entitlements.status` values `refund_requested` / `refunded` and columns `refund_requested_at`, `refunded_at` (migration `add_refund_status_to_entitlements`).
- Migration `pf_calculator_extensions`.

All three are now captured in the baseline file.

## Data-loss findings (Step 0, PostHog vs DB)

- PostHog `assessment_completed` since 2026-09-01: DPDP 2, Labour Code 1, Statutory Health 1. DB rows since then: Statutory Health 1, DPDP 0, Labour Code 0.
- **DPDP: every DB save fails.** `/api/assessment/dpdp-submit` inserts columns that do not exist in production (`user_details`, `maturity_level`, `risk_multipliers`) and sends `user_id: null` into a NOT NULL column. The error was swallowed and the user got a `local_` id. Fixed in Step 3.
- Labour Code: the event fires *before* the submit request, so a completion with no row may just be an abandoned or failed request. Step 3 now logs every insert error so this can be told apart in future.
- POSH, Food Business, State-wise: no rows and no completions — no traffic, not data loss.

## Deploying the 2026-11-30 data-capture build

All migrations below are **additive and backward-compatible**: the code deployed before this build keeps working after each one is applied. Apply them to production **in this order, before merging** the PR, then let Netlify deploy:

1. `20261130000100_lock_down_grants_and_policies.sql`
2. `20261130000200_stop_silent_data_loss.sql`
3. `20261130000300_schedule_retention_jobs.sql`
4. `20261130000400_identity_contacts_orgs_consents.sql`
5. `20261130000410_backfill_identity.sql`
6. `20261130000500_assessment_versions_and_acquisition.sql`
7. `20261130000600_assessment_answers_and_findings.sql`
8. `20261130000800_assessment_types_as_data.sql`
9. `20261130000900_orders_and_invoices.sql`
10. `20261130001000_all_assessments_view.sql`

After the deploy:

- Signed in as the admin, `POST /api/admin/backfill-findings` once (it is safe to repeat). It fills `assessment_answers` and `findings` for rows saved before migration 7.
- Supabase dashboard → Authentication → enable **Leaked password protection**. It is a dashboard setting, not SQL.
- Re-run the Supabase security and performance advisors. The "RLS enabled, no policy" notices for the service-role-only tables are intended.

Notes:

- Migration 1's `ALTER DEFAULT PRIVILEGES` applies to tables created by the role that runs it (`postgres`). A table created from the dashboard as another role still gets Supabase's default grants, so always create tables through migrations.
- Migration 8 changes `assessments.assessment_type` from an enum to text. PostgREST returns a string either way.

## Deferred contract build (not in this PR)

Do these only after the expand build has been live and verified:

- Drop the legacy dual-writes and tables: `payments` (0 rows, unused), `companies` (or keep only as `organizations`' predecessor), `users` writes from the submit routes, the anonymous sentinel user (make `assessments.user_id` nullable first). Drop `profiles`/`users` overlap.
- Make `contact_id` NOT NULL where a contact is always known.
- Drop `expert_call_requests` if still unused. Drop `state_pt_slabs`, `state_s_and_e` and `gst_rates_by_hsn` if still unread (0 rows in production).
- Drop the `assessments.status` enum (`assessment_status`, default `'paid'`) in favour of text.
- Stop storing PII in `responses.userDetails` and `assessments.user_details` once every reader uses `contacts` / `organizations` (readers today: results page, report adapters, `getReportOwner`, `/api/email/send-report`).
- Fold `posh_assessments` and `auto_dealer_assessments` into `assessments`. This needs an explicit decision because it reverses CLAUDE.md §13/§14.

## Open items found along the way (not fixed here)

- **Erasure job:** `/api/me/delete` promises deletion within 30 days, but nothing deletes data. The contact is now marked and consents withdrawn. A purge job needs a decision on what to delete vs. anonymise, since paid orders and invoices must be kept for tax.
- **GST split:** `orders.gst_paise` is left empty. Whether the ₹ prices include GST, and at what rate, is an accounting decision.
- **`GET /api/assessment/food-business-submit?id=`** returns a full row, including contact details, to anyone who has the id. No caller was found; consider removing it.
- **`<EmailGate>` consent ticks** are only sent as PostHog event properties, not stored. They only matter while an assessment's payment flag is off; route them through `recordConsent` if that flow comes back.
- **The Labour Code `assessment_completed` event fires before the submit request.** A completion with no row can be an abandoned request. Insert errors are now reported, so a real failure will show up in PostHog error tracking.
