-- Step 3: stop silent data loss.
--
-- 1. companies.employee_count / industry_type / entity_type are still enums
--    in production (20260614000001 was never applied). The UI sends values
--    like '10-19' and 'Information Technology', so every companies insert has
--    failed — 0 rows ever. Make them text, as that migration intended.
-- 2. The code already writes and reads three assessments columns that never
--    existed in production:
--      * dpdp-submit inserts user_details / maturity_level / risk_multipliers,
--        so every DPDP save failed and fell back to a local_ id;
--      * getReportOwner (lib/report/paid-report.ts) and /api/email/send-report
--        SELECT user_details, so the ownership check behind paid-report email
--        and WhatsApp share links failed for every /results type.
--    Adding them (nullable, no default) is the smallest fix.
-- 3. users.email is unique but case-sensitive. Lower-case existing rows (when
--    that does not collide) so the new case-insensitive lookup finds them.
--
-- Idempotent. Rollback at the bottom.

-- 1 ---------------------------------------------------------------------------
ALTER TABLE public.companies
  ALTER COLUMN employee_count TYPE text USING employee_count::text,
  ALTER COLUMN industry_type  TYPE text USING industry_type::text,
  ALTER COLUMN entity_type    TYPE text USING entity_type::text;

-- 2 ---------------------------------------------------------------------------
ALTER TABLE public.assessments
  ADD COLUMN IF NOT EXISTS user_details jsonb,
  ADD COLUMN IF NOT EXISTS maturity_level text,
  ADD COLUMN IF NOT EXISTS risk_multipliers jsonb;

COMMENT ON COLUMN public.assessments.user_details IS
  'Contact + organisation profile captured at submit (DPDP writes it; other types keep it in responses.userDetails). Contains PII.';

-- 3 ---------------------------------------------------------------------------
UPDATE public.users u
SET email = lower(btrim(u.email))
WHERE u.email <> lower(btrim(u.email))
  AND NOT EXISTS (
    SELECT 1 FROM public.users o
    WHERE o.id <> u.id AND lower(btrim(o.email)) = lower(btrim(u.email))
  );

-- ---------------------------------------------------------------------------
-- Rollback (run manually):
--   ALTER TABLE public.assessments DROP COLUMN user_details, DROP COLUMN maturity_level, DROP COLUMN risk_multipliers;
--   (companies columns stay text: the old enums rejected every value the UI sends)
-- ---------------------------------------------------------------------------
