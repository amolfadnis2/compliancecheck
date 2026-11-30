-- Step 10 checks: the view unifies all three tables and hides the sentinel email.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.users (id, email, full_name) VALUES ('00000000-0000-0000-0000-000000000000', 'anonymous@compliancecheck.local', 'Anonymous User');
INSERT INTO public.assessments (user_id, assessment_type, status, overall_score, responses)
  VALUES ('00000000-0000-0000-0000-000000000000', 'statutory_health', 'completed', 50, '{"userDetails":{"email":"a@b.co","state":"Goa"}}');
INSERT INTO public.posh_assessments (id, email, company_name, overall_score) VALUES (gen_random_uuid(), 'p@q.co', 'Beta', 70);
INSERT INTO public.auto_dealer_assessments (user_email, company_name) VALUES ('d@e.co', 'Gamma Motors');
DO $$ BEGIN
  IF (SELECT count(*) FROM public.all_assessments) <> 3 THEN RAISE EXCEPTION 'view should have 3 rows'; END IF;
  IF (SELECT email FROM public.all_assessments WHERE source_table = 'assessments') <> 'a@b.co' THEN RAISE EXCEPTION 'JSON email not used'; END IF;
  IF (SELECT status FROM public.all_assessments WHERE source_table = 'auto_dealer_assessments') <> 'in_progress' THEN RAISE EXCEPTION 'AD status'; END IF;
END $$;
ROLLBACK;
BEGIN;
SET LOCAL ROLE anon;
DO $$ BEGIN
  PERFORM 1 FROM public.all_assessments;
  RAISE EXCEPTION 'anon can read the view';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
ROLLBACK;
