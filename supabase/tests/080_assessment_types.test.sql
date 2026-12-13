-- Step 8 checks: every type the code writes is accepted; unknown types fail loudly.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.users (id, email, full_name) VALUES ('00000000-0000-0000-0000-000000000000', 'anonymous@compliancecheck.local', 'Anonymous User');
INSERT INTO public.assessments (user_id, assessment_type, status)
SELECT '00000000-0000-0000-0000-000000000000', t, 'completed'
  FROM unnest(ARRAY['statutory_health', 'labour_code', 'dpdp', 'state_wise_compliance', 'food_business', 'gst_compliance',
                    'ctc_calculator', 'gratuity_calculator', 'penalty_exposure']) t;
INSERT INTO public.posh_assessments (id) VALUES (gen_random_uuid());
DO $$ BEGIN
  IF (SELECT assessment_type FROM public.posh_assessments LIMIT 1) <> 'posh' THEN RAISE EXCEPTION 'posh default not fixed'; END IF;
END $$;
INSERT INTO public.assessment_entitlements (assessment_id, assessment_type) VALUES ('x', 'auto_dealer');
DO $$ BEGIN
  INSERT INTO public.assessments (user_id, assessment_type) VALUES ('00000000-0000-0000-0000-000000000000', 'not_a_type');
  RAISE EXCEPTION 'unknown type accepted';
EXCEPTION WHEN foreign_key_violation THEN NULL;
END $$;
ROLLBACK;
