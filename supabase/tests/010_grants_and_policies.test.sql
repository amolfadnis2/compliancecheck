-- Step 2 checks: what anon / authenticated can and cannot do.
-- Each block runs as the role, inside a transaction that is rolled back.
\set ON_ERROR_STOP 1

CREATE OR REPLACE FUNCTION pg_temp.expect_denied(sql text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  BEGIN
    EXECUTE sql;
  EXCEPTION WHEN insufficient_privilege THEN RETURN;
  END;
  RAISE EXCEPTION 'expected permission denied for: %', sql;
END $$;
GRANT EXECUTE ON FUNCTION pg_temp.expect_denied(text) TO anon, authenticated;

-- ---- anon -------------------------------------------------------------------
BEGIN;
SET LOCAL ROLE anon;
SELECT pg_temp.expect_denied($q$INSERT INTO public.otp_attempts (email, otp_hash, action, expires_at) VALUES ('victim@example.com', 'x', 'request', now() + interval '1 hour')$q$);
SELECT pg_temp.expect_denied($q$INSERT INTO public.auto_dealer_assessments (user_email, email_verified) VALUES ('victim@example.com', true)$q$);
SELECT pg_temp.expect_denied($q$INSERT INTO public.assessment_entitlements (assessment_id, assessment_type, status) VALUES ('x', 'dpdp', 'paid')$q$);
SELECT pg_temp.expect_denied($q$SELECT * FROM public.promo_codes$q$);
SELECT pg_temp.expect_denied($q$SELECT * FROM public.assessments$q$);
SELECT pg_temp.expect_denied($q$SELECT * FROM public.users$q$);
SELECT pg_temp.expect_denied($q$INSERT INTO public.users (email, full_name) VALUES ('a@b.c', 'x')$q$);
SELECT pg_temp.expect_denied($q$INSERT INTO public.suggestions (id, suggestion) VALUES (gen_random_uuid(), 'spam')$q$);
SELECT pg_temp.expect_denied($q$INSERT INTO public.posh_assessments (id) VALUES (gen_random_uuid())$q$);
SELECT pg_temp.expect_denied($q$DELETE FROM public.statutory_params$q$);
SELECT pg_temp.expect_denied($q$SELECT public.handle_new_user()$q$);
-- still allowed
SELECT count(*) FROM public.statutory_params;
SELECT count(*) FROM public.epf_interest_rates;
SELECT count(*) FROM public.gst_rates_by_hsn;
SELECT public.get_pf_share('abcdefgh');
ROLLBACK;

-- ---- authenticated ------------------------------------------------------------
BEGIN;
INSERT INTO auth.users (id, email) VALUES ('11111111-1111-1111-1111-111111111111', 'me@example.com');
INSERT INTO public.users (id, email, full_name) VALUES ('22222222-2222-2222-2222-222222222222', 'other@example.com', 'Other');
INSERT INTO public.assessments (id, user_id, assessment_type, overall_score)
  VALUES ('33333333-3333-3333-3333-333333333333', '22222222-2222-2222-2222-222222222222', 'dpdp', 10);
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","email":"me@example.com","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
-- register page path
INSERT INTO public.users (id, email, full_name) VALUES ('11111111-1111-1111-1111-111111111111', 'me@example.com', 'Me');
INSERT INTO public.consent_logs (user_id, consent_type, consent_given) VALUES ('11111111-1111-1111-1111-111111111111', 'privacy_policy', true);
-- identity / PF paths
UPDATE public.profiles SET last_seen_at = now() WHERE id = '11111111-1111-1111-1111-111111111111';
INSERT INTO public.events (user_id, event_name) VALUES ('11111111-1111-1111-1111-111111111111', 'x');
INSERT INTO public.pf_calc_saved (user_id, name, inputs) VALUES ('11111111-1111-1111-1111-111111111111', 'n', '{}');
DO $$ BEGIN
  IF (SELECT count(*) FROM public.assessments) <> 0 THEN RAISE EXCEPTION 'saw another user''s assessment'; END IF;
END $$;
SELECT pg_temp.expect_denied($q$INSERT INTO public.users (id, email, full_name, is_admin) VALUES (gen_random_uuid(), 'x@y.z', 'x', true)$q$);
SELECT pg_temp.expect_denied($q$UPDATE public.assessments SET overall_score = 100$q$);
SELECT pg_temp.expect_denied($q$UPDATE public.profiles SET email_verified_at = now()$q$);
SELECT pg_temp.expect_denied($q$SELECT * FROM public.assessment_entitlements$q$);
SELECT pg_temp.expect_denied($q$INSERT INTO public.otp_attempts (email, otp_hash, action, expires_at) VALUES ('v@x.y', 'x', 'request', now())$q$);
ROLLBACK;

-- RLS blocks inserting a users row for someone else.
BEGIN;
INSERT INTO auth.users (id, email) VALUES ('11111111-1111-1111-1111-111111111111', 'me@example.com');
SELECT set_config('request.jwt.claims', '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}', true);
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  INSERT INTO public.users (id, email, full_name) VALUES (gen_random_uuid(), 'x@y.z', 'x');
  RAISE EXCEPTION 'RLS should have blocked this insert';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
ROLLBACK;
