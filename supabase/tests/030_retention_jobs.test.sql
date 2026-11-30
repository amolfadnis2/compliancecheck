-- Step 4 checks: both retention jobs are scheduled exactly once.
\set ON_ERROR_STOP 1
DO $$ BEGIN
  IF (SELECT count(*) FROM cron.job WHERE jobname IN ('pf-calc-purge-expired', 'otp-attempts-purge')) <> 2 THEN
    RAISE EXCEPTION 'retention jobs not scheduled';
  END IF;
END $$;
