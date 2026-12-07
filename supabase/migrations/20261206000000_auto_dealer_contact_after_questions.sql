-- Auto Dealer asks for contact details after phase 6 (2026-12 assessment
-- baseline): /api/assessment/auto-dealer/start now creates the row before any
-- email is known, and /api/assessment/auto-dealer/contact fills user_email,
-- full_name, phone and company_name in later. The baseline had user_email
-- NOT NULL, which would make every /start insert fail.
--
-- Rows that never reach the contact step keep user_email NULL (the report
-- route answers 403 contact_required for them).
--
-- Idempotent. Rollback (only once no NULL rows remain):
--   ALTER TABLE public.auto_dealer_assessments ALTER COLUMN user_email SET NOT NULL;

ALTER TABLE public.auto_dealer_assessments ALTER COLUMN user_email DROP NOT NULL;
