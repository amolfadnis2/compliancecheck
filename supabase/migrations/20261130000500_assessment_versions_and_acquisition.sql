-- Step 6: which question set / scorer produced each row, and where the
-- person came from.
--
--   question_set_version  ASSESSMENT_LAST_REVIEWED date of the type at submit
--   scoring_version       SCORING_VERSIONS (src/lib/assessments/scoring-versions.ts)
--   acquisition           whitelisted first-touch data: utm_*, gclid flag,
--                         referrer host, landing path, entry source (no PII)
--   channel               derived bucket for reporting / CAC
--
-- Rows before this migration keep NULLs (unknown version / channel).
-- Idempotent. Rollback: drop the four columns on the three tables.

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['assessments', 'posh_assessments', 'auto_dealer_assessments'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS question_set_version text', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS scoring_version text', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS acquisition jsonb', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS channel text', t);
    EXECUTE format('ALTER TABLE public.%I DROP CONSTRAINT IF EXISTS %I', t, t || '_channel_check');
    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I CHECK (channel IS NULL OR channel IN (''organic'', ''paid_search'', ''partner'', ''direct'', ''social'', ''email'', ''other''))',
      t, t || '_channel_check');
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (channel, created_at) WHERE channel IS NOT NULL', 'idx_' || t || '_channel', t);
  END LOOP;
END $$;

CREATE INDEX IF NOT EXISTS idx_assessments_type_version
  ON public.assessments (assessment_type, question_set_version);
