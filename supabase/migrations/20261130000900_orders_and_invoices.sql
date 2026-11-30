-- Step 9: commerce ready for bundles, partner bulk buys and subscriptions.
--
-- Before: a purchase was an assessment_entitlements row — one assessment per
-- payment, no invoice number, assessment_id as free text. That cannot model
-- a Readiness Pack (several assessments, one payment), partner bulk pricing,
-- a monthly plan or a GST invoice.
--
--   orders         one per checkout (Razorpay order or promo waiver)
--   order_items    what the order bought (today: exactly one assessment)
--   invoice_counters + assign_invoice_number()
--                  consecutive GST invoice numbers per financial year:
--                  CC/26-27/000123 (15 chars; GST allows 16), restarting at
--                  000001 every 1 April (IST). Only paid orders with an
--                  amount get one; waivers do not.
--
-- assessment_entitlements stays the paywall's source of truth and gains
-- order_id. Service role only. Idempotent. Rollback at the bottom.

CREATE TABLE IF NOT EXISTS public.orders (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id          uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
  organization_id     uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  preparer_id         uuid REFERENCES public.report_preparers(id) ON DELETE SET NULL,
  submission_mode     text NOT NULL DEFAULT 'self'
                      CHECK (submission_mode IN ('self', 'partner_on_behalf', 'client_via_partner_link')),
  status              text NOT NULL DEFAULT 'created'
                      CHECK (status IN ('created', 'paid', 'failed', 'waived', 'refund_requested', 'refunded')),
  payment_method      text CHECK (payment_method IN ('razorpay', 'waiver')),
  amount_paise        integer NOT NULL CHECK (amount_paise >= 0),
  gst_paise           integer CHECK (gst_paise IS NULL OR gst_paise >= 0),
  currency            text NOT NULL DEFAULT 'INR',
  razorpay_order_id   text UNIQUE,
  razorpay_payment_id text,
  promo_code          text,
  invoice_number      text UNIQUE CHECK (invoice_number IS NULL OR length(invoice_number) <= 16),
  invoice_fy          text,
  invoice_seq         integer,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  paid_at             timestamptz,
  refunded_at         timestamptz,
  UNIQUE (invoice_fy, invoice_seq)
);
CREATE INDEX IF NOT EXISTS idx_orders_contact ON public.orders (contact_id) WHERE contact_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_preparer ON public.orders (preparer_id) WHERE preparer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON public.orders (status, created_at);

CREATE TABLE IF NOT EXISTS public.order_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  assessment_type  text NOT NULL REFERENCES public.ref_assessment_types(code),
  assessment_ref   text NOT NULL,
  unit_price_paise integer NOT NULL CHECK (unit_price_paise >= 0),
  created_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (order_id, assessment_type, assessment_ref)
);
CREATE INDEX IF NOT EXISTS idx_order_items_assessment ON public.order_items (assessment_ref, assessment_type);

ALTER TABLE public.assessment_entitlements
  ADD COLUMN IF NOT EXISTS order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_ae_order_id ON public.assessment_entitlements (order_id) WHERE order_id IS NOT NULL;

DROP TRIGGER IF EXISTS orders_updated_at ON public.orders;
CREATE TRIGGER orders_updated_at BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Invoice numbering -------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoice_counters (
  fy       text PRIMARY KEY,          -- '26-27'
  last_seq integer NOT NULL DEFAULT 0
);

-- Indian financial year (April-March, IST) of a timestamp, as 'YY-YY'.
CREATE OR REPLACE FUNCTION public.indian_fy(ts timestamptz)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT to_char(make_date(y, 1, 1), 'YY') || '-' || to_char(make_date(y + 1, 1, 1), 'YY')
  FROM (SELECT CASE WHEN extract(month FROM ts AT TIME ZONE 'Asia/Kolkata') >= 4
                    THEN extract(year FROM ts AT TIME ZONE 'Asia/Kolkata')::int
                    ELSE extract(year FROM ts AT TIME ZONE 'Asia/Kolkata')::int - 1 END AS y) s
$$;

-- Gives a paid order its invoice number exactly once. The counter row lock
-- makes numbers consecutive under concurrency. Returns the number (existing
-- or new), or NULL when the order is not invoiceable (unpaid / zero amount).
CREATE OR REPLACE FUNCTION public.assign_invoice_number(p_order_id uuid)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  o   public.orders%ROWTYPE;
  v_fy  text;
  v_seq integer;
  v_no  text;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF o.invoice_number IS NOT NULL THEN RETURN o.invoice_number; END IF;
  IF o.status <> 'paid' OR o.amount_paise <= 0 THEN RETURN NULL; END IF;

  v_fy := public.indian_fy(coalesce(o.paid_at, now()));
  INSERT INTO public.invoice_counters (fy, last_seq) VALUES (v_fy, 1)
  ON CONFLICT (fy) DO UPDATE SET last_seq = public.invoice_counters.last_seq + 1
  RETURNING last_seq INTO v_seq;

  v_no := 'CC/' || v_fy || '/' || lpad(v_seq::text, 6, '0');
  UPDATE public.orders SET invoice_number = v_no, invoice_fy = v_fy, invoice_seq = v_seq WHERE id = p_order_id;
  RETURN v_no;
END $$;

REVOKE ALL ON FUNCTION public.assign_invoice_number(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.indian_fy(timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assign_invoice_number(uuid), public.indian_fy(timestamptz) TO service_role;

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_counters ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.orders, public.order_items, public.invoice_counters FROM anon, authenticated;
GRANT ALL ON public.orders, public.order_items, public.invoice_counters TO service_role;

-- ---------------------------------------------------------------------------
-- Rollback (run manually):
--   ALTER TABLE public.assessment_entitlements DROP COLUMN order_id;
--   DROP FUNCTION public.assign_invoice_number(uuid), public.indian_fy(timestamptz);
--   DROP TABLE public.order_items, public.orders, public.invoice_counters;
-- Issued invoice numbers must never be reused: export orders first.
-- ---------------------------------------------------------------------------
