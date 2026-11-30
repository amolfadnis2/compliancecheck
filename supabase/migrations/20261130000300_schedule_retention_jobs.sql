-- Step 4: schedule the data-retention jobs (DPDP storage limitation).
--
-- 20261022000000_pf_calculator.sql was applied to production *without* its
-- cron.schedule call: cron.job is empty, so PF calculation sessions (180 days)
-- and share links (90 days) are never purged. Also purge OTP rows after 30
-- days — they are only needed for rate limiting and verification.
--
-- cron.schedule upserts by job name, so this is safe to re-run.
-- Times are UTC: 20:30 UTC = 02:00 IST.

-- pg_cron is already enabled in production (the cron schema exists); the
-- guard keeps this runnable on a local Postgres without the extension.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_available_extensions WHERE name = 'pg_cron') THEN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  END IF;
END $$;

SELECT cron.schedule(
  'pf-calc-purge-expired',
  '30 20 * * *',
  $$
    DELETE FROM public.pf_calc_sessions WHERE expires_at < NOW();
    DELETE FROM public.pf_calc_shares WHERE expires_at < NOW();
  $$
);

SELECT cron.schedule(
  'otp-attempts-purge',
  '40 20 * * *',
  $$ DELETE FROM public.otp_attempts WHERE created_at < NOW() - INTERVAL '30 days'; $$
);

-- ---------------------------------------------------------------------------
-- Rollback (run manually):
--   SELECT cron.unschedule('pf-calc-purge-expired');
--   SELECT cron.unschedule('otp-attempts-purge');
-- ---------------------------------------------------------------------------
