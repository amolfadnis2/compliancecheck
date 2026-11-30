-- Step 9 checks: invoice numbering is per Indian FY, consecutive, once per order.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE service_role;
DO $$ BEGIN
  IF public.indian_fy('2026-03-31 20:00:00+00') <> '26-27' THEN RAISE EXCEPTION 'IST rollover: 1 Apr 01:30 IST is FY 26-27'; END IF;
  IF public.indian_fy('2026-03-31 18:00:00+00') <> '25-26' THEN RAISE EXCEPTION '31 Mar 23:30 IST is FY 25-26'; END IF;
END $$;

INSERT INTO public.orders (id, status, amount_paise, paid_at) VALUES
  ('c0000000-0000-0000-0000-000000000001', 'paid', 249900, '2026-11-30 10:00+05:30'),
  ('c0000000-0000-0000-0000-000000000002', 'paid', 249900, '2026-12-01 10:00+05:30'),
  ('c0000000-0000-0000-0000-000000000003', 'waived', 0, '2026-12-01 10:00+05:30'),
  ('c0000000-0000-0000-0000-000000000004', 'paid', 249900, '2027-04-01 09:00+05:30');
INSERT INTO public.order_items (order_id, assessment_type, assessment_ref, unit_price_paise)
  VALUES ('c0000000-0000-0000-0000-000000000001', 'dpdp', 'a1', 249900);

DO $$ BEGIN
  IF public.assign_invoice_number('c0000000-0000-0000-0000-000000000001') <> 'CC/26-27/000001' THEN RAISE EXCEPTION 'first'; END IF;
  IF public.assign_invoice_number('c0000000-0000-0000-0000-000000000001') <> 'CC/26-27/000001' THEN RAISE EXCEPTION 'not idempotent'; END IF;
  IF public.assign_invoice_number('c0000000-0000-0000-0000-000000000002') <> 'CC/26-27/000002' THEN RAISE EXCEPTION 'second'; END IF;
  IF public.assign_invoice_number('c0000000-0000-0000-0000-000000000003') IS NOT NULL THEN RAISE EXCEPTION 'waiver invoiced'; END IF;
  IF public.assign_invoice_number('c0000000-0000-0000-0000-000000000004') <> 'CC/27-28/000001' THEN RAISE EXCEPTION 'new FY does not restart'; END IF;
END $$;
ROLLBACK;

BEGIN;
SET LOCAL ROLE anon;
DO $$ BEGIN
  PERFORM public.assign_invoice_number(gen_random_uuid());
  RAISE EXCEPTION 'anon can assign invoice numbers';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
ROLLBACK;
