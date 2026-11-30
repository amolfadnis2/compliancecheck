-- Step 2: lock down grants, RLS policies and functions.
--
-- Before: role `anon` (the public key in every browser) held INSERT / UPDATE /
-- DELETE / SELECT on every public table, and RLS was the only barrier. Several
-- tables had `WITH CHECK (true)` INSERT policies although every legitimate
-- write to them goes through a service-role API route. Notably:
--   * otp_attempts  — anyone could insert their own otp_hash for any email and
--                     then "verify" it via /api/auth/otp/verify;
--   * auto_dealer_assessments — anyone could insert email_verified = true.
--
-- After:
--   * anon: SELECT on the five public reference tables only (+ get_pf_share RPC).
--   * authenticated: exactly the browser / server-action paths that exist today
--       - register page: INSERT own users row (no is_admin), INSERT own consent_logs
--       - identity: SELECT / UPDATE own profiles row, SELECT / INSERT own events
--       - PF calculator: SELECT / INSERT / DELETE own pf_calc_saved
--       - results page: SELECT own assessments (user_id = auth.uid())
--   * everything else: service role only.
-- New tables start closed (default privileges revoked).
--
-- Idempotent. Rollback at the bottom.

-- 1. Grants -------------------------------------------------------------------
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon, authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated, PUBLIC;

GRANT SELECT ON public.statutory_params, public.epf_interest_rates,
                public.state_pt_slabs, public.state_s_and_e, public.gst_rates_by_hsn
  TO anon, authenticated;

GRANT SELECT ON public.users TO authenticated;
GRANT INSERT (id, email, full_name, phone, consent_timestamp, consent_version, consent_ip,
              marketing_consent, company_name, industry_type, employee_count, registered_state)
  ON public.users TO authenticated;
GRANT SELECT, INSERT ON public.consent_logs TO authenticated;
GRANT SELECT ON public.profiles TO authenticated;
GRANT UPDATE (full_name, phone, company_name, state, employee_count_range, industry,
              first_source, sources_used, lifecycle_stage, marketing_consent_at,
              deadline_reminders_consent_at, deletion_requested_at, last_seen_at)
  ON public.profiles TO authenticated;
GRANT SELECT, INSERT ON public.events TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.pf_calc_saved TO authenticated;
GRANT SELECT ON public.assessments, public.companies, public.payments TO authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;

-- 2. Policies -------------------------------------------------------------------
-- Open INSERT policies on tables that only service-role routes write.
DROP POLICY IF EXISTS otp_anon_insert ON public.otp_attempts;
DROP POLICY IF EXISTS ada_anon_insert ON public.auto_dealer_assessments;
DROP POLICY IF EXISTS ada_owner_update ON public.auto_dealer_assessments;
DROP POLICY IF EXISTS "Anyone can insert posh assessments" ON public.posh_assessments;
DROP POLICY IF EXISTS "Anyone can insert suggestions" ON public.suggestions;
DROP POLICY IF EXISTS "Allow anonymous feedback inserts" ON public.feedback;
DROP POLICY IF EXISTS "Service role full access" ON public.feedback;
DROP POLICY IF EXISTS "Allow anonymous inserts" ON public.expert_call_requests;
DROP POLICY IF EXISTS "Allow company inserts via service role" ON public.companies;
DROP POLICY IF EXISTS "Allow user inserts via service role" ON public.users;

-- Owner policies were FOR ALL (owner could rewrite their own score): SELECT only.
DROP POLICY IF EXISTS "Users can view own assessments" ON public.assessments;
CREATE POLICY "Users can view own assessments" ON public.assessments
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users can view own payments" ON public.payments;
CREATE POLICY "Users can view own payments" ON public.payments
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users can view own companies" ON public.companies;
CREATE POLICY "Users can view own companies" ON public.companies
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);

-- Register page creates its own users row right after sign-up.
DROP POLICY IF EXISTS "Users can insert own row" ON public.users;
CREATE POLICY "Users can insert own row" ON public.users
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = id);
DROP POLICY IF EXISTS "Users can update own profile" ON public.users;  -- no UPDATE grant any more

-- Scope the remaining owner policies to `authenticated` (they were TO public).
DROP POLICY IF EXISTS "Users can view own profile" ON public.users;
CREATE POLICY "Users can view own profile" ON public.users
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
DROP POLICY IF EXISTS "Users can insert consent logs" ON public.consent_logs;
CREATE POLICY "Users can insert consent logs" ON public.consent_logs
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS "Users can view own consent logs" ON public.consent_logs;
CREATE POLICY "Users can view own consent logs" ON public.consent_logs
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS users_read_own_profile ON public.profiles;
CREATE POLICY users_read_own_profile ON public.profiles
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = id);
DROP POLICY IF EXISTS users_update_own_profile ON public.profiles;
CREATE POLICY users_update_own_profile ON public.profiles
  FOR UPDATE TO authenticated USING ((SELECT auth.uid()) = id) WITH CHECK ((SELECT auth.uid()) = id);
DROP POLICY IF EXISTS users_read_own_events ON public.events;
CREATE POLICY users_read_own_events ON public.events
  FOR SELECT TO authenticated USING ((SELECT auth.uid()) = user_id);
DROP POLICY IF EXISTS users_insert_own_events ON public.events;
CREATE POLICY users_insert_own_events ON public.events
  FOR INSERT TO authenticated WITH CHECK ((SELECT auth.uid()) = user_id);

-- 3. Functions ------------------------------------------------------------------
ALTER FUNCTION public.update_updated_at() SET search_path = '';
ALTER FUNCTION public.set_updated_at() SET search_path = '';
ALTER FUNCTION public.update_auto_dealer_updated_at() SET search_path = '';

-- Trigger functions are not RPC endpoints.
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_user_email_verified() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_auto_dealer_updated_at() FROM PUBLIC, anon, authenticated;

-- Share links are read by exact slug only (unchanged, restated).
REVOKE ALL ON FUNCTION public.get_pf_share(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_pf_share(text) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- Rollback (run manually) — restores the previous, permissive state:
--   GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;
--   ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated;
--   CREATE POLICY otp_anon_insert ON public.otp_attempts FOR INSERT TO anon, authenticated WITH CHECK (true);
--   CREATE POLICY ada_anon_insert ON public.auto_dealer_assessments FOR INSERT TO anon, authenticated WITH CHECK (true);
--   CREATE POLICY "Allow user inserts via service role" ON public.users FOR INSERT WITH CHECK (true);
--   (other dropped policies: see supabase/baseline/20261130_live_schema.sql)
-- ---------------------------------------------------------------------------
