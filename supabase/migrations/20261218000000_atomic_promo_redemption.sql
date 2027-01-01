-- Atomic promo-code redemption.
--
-- /api/payment/redeem-waiver used to read used_count, grant the entitlement,
-- then write used_count + 1 as a separate best-effort update. Two requests at
-- the same moment both passed the check, so a 1-use code unlocked two reports
-- (and a failed update left the code reusable).
--
--  * redeem_promo_code()  locks the code row, checks it, counts the use and
--                         writes the promo_redemptions audit row in one
--                         transaction. Returns 'ok' or why it was refused:
--                         'invalid' (unknown or inactive), 'expired',
--                         'exhausted', 'wrong_type'.
--  * release_promo_code() gives the use back when the entitlement write that
--                         follows fails, so the buyer can try again.
--
-- Service role only. Idempotent. Rollback at the bottom.

CREATE OR REPLACE FUNCTION public.redeem_promo_code(
  p_code text,
  p_assessment_id text,
  p_assessment_type text,
  p_email text
)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  pc public.promo_codes%ROWTYPE;
BEGIN
  SELECT * INTO pc FROM public.promo_codes WHERE code = upper(btrim(p_code)) FOR UPDATE;
  IF NOT FOUND OR NOT pc.active THEN RETURN 'invalid'; END IF;
  IF pc.expires_at IS NOT NULL AND pc.expires_at < now() THEN RETURN 'expired'; END IF;
  IF pc.max_uses IS NOT NULL AND pc.used_count >= pc.max_uses THEN RETURN 'exhausted'; END IF;
  IF NOT ('all' = ANY (pc.applies_to) OR p_assessment_type = ANY (pc.applies_to)) THEN RETURN 'wrong_type'; END IF;

  UPDATE public.promo_codes SET used_count = used_count + 1 WHERE id = pc.id;
  INSERT INTO public.promo_redemptions (promo_code, assessment_id, assessment_type, email)
  VALUES (pc.code, p_assessment_id, p_assessment_type, p_email);
  RETURN 'ok';
END $$;

CREATE OR REPLACE FUNCTION public.release_promo_code(p_code text, p_assessment_id text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_code text := upper(btrim(p_code));
BEGIN
  DELETE FROM public.promo_redemptions
  WHERE id = (
    SELECT id FROM public.promo_redemptions
    WHERE promo_code = v_code AND assessment_id = p_assessment_id
    ORDER BY redeemed_at DESC LIMIT 1
  );
  IF NOT FOUND THEN RETURN false; END IF;
  UPDATE public.promo_codes SET used_count = greatest(used_count - 1, 0) WHERE code = v_code;
  RETURN true;
END $$;

REVOKE ALL ON FUNCTION public.redeem_promo_code(text, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.release_promo_code(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.redeem_promo_code(text, text, text, text), public.release_promo_code(text, text) TO service_role;

-- Rollback (deploy the previous redeem-waiver route first):
--   DROP FUNCTION IF EXISTS public.redeem_promo_code(text, text, text, text);
--   DROP FUNCTION IF EXISTS public.release_promo_code(text, text);
