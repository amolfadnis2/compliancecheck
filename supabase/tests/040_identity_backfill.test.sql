-- Step 5 checks: the backfill builds contacts / organizations from realistic
-- legacy rows, then a second run changes nothing. Rolled back.
\set ON_ERROR_STOP 1
BEGIN;

INSERT INTO public.users (id, email, full_name) VALUES
  ('00000000-0000-0000-0000-000000000000', 'anonymous@compliancecheck.local', 'Anonymous User'),
  ('55555555-5555-5555-5555-555555555555', 'founder@acme.in', 'Asha'),
  ('66666666-6666-6666-6666-666666666666', 'hr@beta.in', 'Ravi');
UPDATE public.users SET marketing_consent = true, consent_version = '1.0' WHERE id = '66666666-6666-6666-6666-666666666666';

-- a sentinel row whose JSON names a real user (mixed case), and a DPDP-style row
INSERT INTO public.assessments (id, user_id, assessment_type, status, responses) VALUES
  ('a0000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000000', 'statutory_health', 'completed',
   '{"userDetails":{"email":"Founder@Acme.in","fullName":"Asha K","phone":"98765 43210","companyName":"Acme Pvt Ltd","state":"Maharashtra","employeeCount":"10-19","industry":"Information Technology"}}'),
  ('a0000000-0000-0000-0000-000000000002', '55555555-5555-5555-5555-555555555555', 'labour_code', 'completed',
   '{"userDetails":{"contactEmail":"founder@acme.in","companyName":"ACME PVT LTD ","state":"Maharashtra","employeeCount":"20-49","industry":"Information Technology"}}');
INSERT INTO public.assessments (id, user_id, assessment_type, status, user_details) VALUES
  ('a0000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000000', 'dpdp', 'completed',
   '{"state":"Karnataka","employeeCount":"50-99 employees","industry":"it_services"}');
INSERT INTO public.posh_assessments (id, email, full_name, company_name) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'HR@beta.in', 'Ravi', 'Beta LLP');
INSERT INTO public.assessment_entitlements (assessment_id, assessment_type, status, email)
  VALUES ('a0000000-0000-0000-0000-000000000001', 'statutory_health', 'paid', 'founder@acme.in');

\i supabase/migrations/20261130000410_backfill_identity.sql

DO $$
DECLARE n int;
BEGIN
  SELECT count(*) INTO n FROM public.contacts;
  IF n <> 2 THEN RAISE EXCEPTION 'expected 2 contacts, got %', n; END IF;
  IF (SELECT phone FROM public.contacts WHERE email = 'founder@acme.in') <> '919876543210' THEN
    RAISE EXCEPTION 'phone not normalised'; END IF;
  -- same contact + same company (case/space-insensitive) => one organization
  IF (SELECT count(DISTINCT organization_id) FROM public.assessments WHERE id IN
      ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002')) <> 1 THEN
    RAISE EXCEPTION 'Acme should be one organization'; END IF;
  IF (SELECT size_band_code FROM public.organizations o JOIN public.assessments a ON a.organization_id = o.id
       WHERE a.id = 'a0000000-0000-0000-0000-000000000003') <> '50-99' THEN
    RAISE EXCEPTION 'size band not normalised'; END IF;
  IF (SELECT user_id FROM public.assessments WHERE id = 'a0000000-0000-0000-0000-000000000001')
     <> '55555555-5555-5555-5555-555555555555' THEN RAISE EXCEPTION 'sentinel row not re-homed'; END IF;
  IF (SELECT contact_id FROM public.assessment_entitlements LIMIT 1) IS NULL THEN
    RAISE EXCEPTION 'entitlement not linked'; END IF;
  IF (SELECT count(*) FROM public.consents WHERE purpose = 'marketing') <> 1 THEN
    RAISE EXCEPTION 'marketing consent not backfilled'; END IF;
  IF (SELECT count(*) FROM public.org_members) <> 2 THEN RAISE EXCEPTION 'org_members wrong'; END IF;
END $$;

-- idempotent
CREATE TEMP TABLE before AS SELECT (SELECT count(*) FROM public.contacts) c, (SELECT count(*) FROM public.organizations) o, (SELECT count(*) FROM public.consents) k;
\i supabase/migrations/20261130000410_backfill_identity.sql
DO $$ BEGIN
  IF (SELECT (c, o, k) FROM before) IS DISTINCT FROM
     (SELECT ((SELECT count(*) FROM public.contacts), (SELECT count(*) FROM public.organizations), (SELECT count(*) FROM public.consents))) THEN
    RAISE EXCEPTION 'backfill is not idempotent'; END IF;
END $$;

ROLLBACK;
