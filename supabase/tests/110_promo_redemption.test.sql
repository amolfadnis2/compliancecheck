-- Promo codes: redeem_promo_code() counts each use once, in one transaction,
-- and refuses expired / used-up / inactive / wrong-type codes;
-- release_promo_code() gives a use back. Concurrency is covered by the row
-- lock (FOR UPDATE); this file checks the rules.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.promo_codes (code, applies_to, max_uses, expires_at, active) VALUES
  ('PILOT-ONE', '{all}', 1, '2027-01-31 23:59:00+05:30', true),
  ('PILOT-POSH', '{posh}', 5, NULL, true),
  ('PILOT-OLD', '{all}', 5, '2026-01-01 00:00:00+05:30', true),
  ('PILOT-OFF', '{all}', 5, NULL, false);

DO $$ BEGIN
  IF public.redeem_promo_code('  pilot-one ', 'a1', 'dpdp', 'p@x.test') <> 'ok' THEN RAISE EXCEPTION 'case/whitespace not normalised'; END IF;
  IF (SELECT used_count FROM public.promo_codes WHERE code = 'PILOT-ONE') <> 1 THEN RAISE EXCEPTION 'use not counted'; END IF;
  IF (SELECT count(*) FROM public.promo_redemptions WHERE promo_code = 'PILOT-ONE' AND assessment_id = 'a1') <> 1 THEN RAISE EXCEPTION 'no audit row'; END IF;
  IF public.redeem_promo_code('PILOT-ONE', 'a2', 'dpdp', 'q@x.test') <> 'exhausted' THEN RAISE EXCEPTION '1-use code used twice'; END IF;
  IF (SELECT used_count FROM public.promo_codes WHERE code = 'PILOT-ONE') <> 1 THEN RAISE EXCEPTION 'refusal changed the count'; END IF;

  IF public.redeem_promo_code('PILOT-POSH', 'a3', 'dpdp', 'p@x.test') <> 'wrong_type' THEN RAISE EXCEPTION 'type not checked'; END IF;
  IF public.redeem_promo_code('PILOT-POSH', 'a3', 'posh', 'p@x.test') <> 'ok' THEN RAISE EXCEPTION 'listed type refused'; END IF;
  IF public.redeem_promo_code('PILOT-OLD', 'a4', 'dpdp', 'p@x.test') <> 'expired' THEN RAISE EXCEPTION 'expiry not checked'; END IF;
  IF public.redeem_promo_code('PILOT-OFF', 'a4', 'dpdp', 'p@x.test') <> 'invalid' THEN RAISE EXCEPTION 'inactive accepted'; END IF;
  IF public.redeem_promo_code('NO-SUCH-CODE', 'a4', 'dpdp', 'p@x.test') <> 'invalid' THEN RAISE EXCEPTION 'unknown accepted'; END IF;

  -- Giving the use back frees the code for one more redemption.
  IF NOT public.release_promo_code('pilot-one', 'a1') THEN RAISE EXCEPTION 'release failed'; END IF;
  IF (SELECT used_count FROM public.promo_codes WHERE code = 'PILOT-ONE') <> 0 THEN RAISE EXCEPTION 'release did not decrement'; END IF;
  IF public.release_promo_code('PILOT-ONE', 'a1') THEN RAISE EXCEPTION 'released twice'; END IF;
  IF public.redeem_promo_code('PILOT-ONE', 'a2', 'dpdp', 'q@x.test') <> 'ok' THEN RAISE EXCEPTION 'released use not reusable'; END IF;
END $$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE anon;
DO $$ BEGIN
  PERFORM public.redeem_promo_code('X', 'a1', 'dpdp', 'p@x.test');
  RAISE EXCEPTION 'anon can redeem promo codes';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
DO $$ BEGIN
  PERFORM public.release_promo_code('X', 'a1');
  RAISE EXCEPTION 'authenticated can release promo codes';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
ROLLBACK;
