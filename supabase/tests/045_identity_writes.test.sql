-- Step 5 checks: the row shapes src/lib/persistence/identity.ts writes.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE service_role;
INSERT INTO public.contacts (email, last_seen_at, full_name, phone) VALUES ('Founder@Acme.in', now(), 'Asha', '919876543210')
  ON CONFLICT (email) DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at;
-- citext: a different case is the same contact
INSERT INTO public.contacts (email, last_seen_at) VALUES ('founder@acme.in', now())
  ON CONFLICT (email) DO UPDATE SET last_seen_at = EXCLUDED.last_seen_at;
DO $$ BEGIN IF (SELECT count(*) FROM public.contacts) <> 1 THEN RAISE EXCEPTION 'email is not case-insensitive'; END IF; END $$;
DO $$ BEGIN
  INSERT INTO public.contacts (email, phone) VALUES ('x@y.z', '98765');
  RAISE EXCEPTION 'bad phone accepted';
EXCEPTION WHEN check_violation THEN NULL;
END $$;
INSERT INTO public.organizations (name, state, size_band, size_band_code, industry, industry_code, created_by_contact_id)
  SELECT 'Acme Pvt Ltd', 'Maharashtra', '10-19', '10-19', 'Information Technology', 'Information Technology', id FROM public.contacts;
SELECT id FROM public.organizations WHERE name_key = 'acme pvt ltd';
DO $$ BEGIN
  INSERT INTO public.organizations (name, created_by_contact_id) SELECT ' ACME PVT LTD', id FROM public.contacts;
  RAISE EXCEPTION 'duplicate organization accepted';
EXCEPTION WHEN unique_violation THEN NULL;
END $$;
INSERT INTO public.org_members (organization_id, contact_id, role) SELECT o.id, c.id, 'owner' FROM public.organizations o, public.contacts c
  ON CONFLICT (organization_id, contact_id) DO NOTHING;
INSERT INTO public.consents (contact_id, purpose, policy_version, source, ip_hash) SELECT id, 'lead_followup', 'v1', 'pf_calculator', 'abc' FROM public.contacts;
ROLLBACK;

-- anon cannot see any of it
BEGIN;
SET LOCAL ROLE anon;
DO $$ BEGIN
  PERFORM 1 FROM public.contacts;
  RAISE EXCEPTION 'anon can read contacts';
EXCEPTION WHEN insufficient_privilege THEN NULL;
END $$;
SELECT count(*) FROM public.ref_industries;
ROLLBACK;
