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
