-- Step 6 checks: version / acquisition / channel columns accept what the code writes.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.users (id, email, full_name) VALUES ('00000000-0000-0000-0000-000000000000', 'anonymous@compliancecheck.local', 'Anonymous User');
INSERT INTO public.assessments (user_id, assessment_type, status, question_set_version, scoring_version, acquisition, channel)
  VALUES ('00000000-0000-0000-0000-000000000000', 'dpdp', 'completed', '2026-11-22', '1', '{"utm_medium":"cpc","gclid":true}', 'paid_search');
INSERT INTO public.posh_assessments (id, question_set_version, scoring_version, acquisition, channel)
  VALUES (gen_random_uuid(), '2026-11-22', '1', '{}', 'direct');
INSERT INTO public.auto_dealer_assessments (user_email, question_set_version, scoring_version, acquisition, channel)
  VALUES ('a@b.co', '2026-11-22', '1', '{}', 'partner');
DO $$ BEGIN
  INSERT INTO public.assessments (user_id, assessment_type, channel) VALUES ('00000000-0000-0000-0000-000000000000', 'dpdp', 'billboard');
  RAISE EXCEPTION 'bad channel accepted';
EXCEPTION WHEN check_violation THEN NULL;
END $$;
ROLLBACK;
