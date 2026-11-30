-- Step 7 checks: answer / finding upserts behave as recordAnswersAndFindings expects.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.assessment_answers (assessment_ref, assessment_table, assessment_type, question_id, answer, question_set_version)
  VALUES ('a0000000-0000-0000-0000-000000000001', 'assessments', 'dpdp', 'CM_01', 'no', '2026-11-22')
  ON CONFLICT (assessment_ref, question_id) DO UPDATE SET answer = EXCLUDED.answer;
INSERT INTO public.findings (assessment_ref, assessment_table, assessment_type, question_id, severity, title)
  VALUES ('a0000000-0000-0000-0000-000000000001', 'assessments', 'dpdp', 'CM_01', 'high', 'Consent notice');
UPDATE public.findings SET status = 'in_progress';
-- re-submit: severity refreshes, status is kept (status not in the payload)
INSERT INTO public.findings (assessment_ref, assessment_table, assessment_type, question_id, severity, title)
  VALUES ('a0000000-0000-0000-0000-000000000001', 'assessments', 'dpdp', 'CM_01', 'medium', 'Consent notice')
  ON CONFLICT (assessment_ref, question_id) DO UPDATE SET severity = EXCLUDED.severity, title = EXCLUDED.title;
DO $$ BEGIN
  IF (SELECT status || '/' || severity FROM public.findings) <> 'in_progress/medium' THEN RAISE EXCEPTION 'status was reset'; END IF;
END $$;
DO $$ BEGIN
  INSERT INTO public.findings (assessment_ref, assessment_table, assessment_type, question_id, severity)
    VALUES (gen_random_uuid(), 'assessments', 'dpdp', 'X', 'urgent');
  RAISE EXCEPTION 'bad severity accepted';
EXCEPTION WHEN check_violation THEN NULL;
END $$;
ROLLBACK;
