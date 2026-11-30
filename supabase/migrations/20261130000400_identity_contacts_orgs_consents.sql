-- Step 5: one identity — contacts, organizations, org_members, consents.
--
-- Before: one person's email lived in users (case-sensitive), profiles, leads,
-- report_preparers and inline on 6 other tables; the business being assessed
-- only existed as text inside each assessment's JSON. That blocks partner
-- client lists, re-assessment, the Workspace, benchmarks by industry/size/state
-- and DPDP erasure.
--
--   contacts       one row per person, keyed by case-insensitive email
--   organizations  the assessed business (raw profile values + normalised codes)
--   org_members    contact <-> organization, with a role (owner / partner / …)
--   consents       purpose-specific consent ledger (grant + withdrawal)
--
-- Plus nullable contact_id / organization_id on every table that carries a
-- person or a business today. Additive only: the legacy users / companies
-- writes continue (dual-write) until the deferred contract build.
-- All four tables are service-role only (RLS on, no policies, no grants).
--
-- Idempotent. Backfill: 20261130000410. Rollback at the bottom.

-- Lookup tables (seeded from src/lib/constants/india.ts) ------------------------
CREATE TABLE IF NOT EXISTS public.ref_size_bands (
  code       text PRIMARY KEY,
  label      text NOT NULL,
  min_staff  integer,
  sort_order integer NOT NULL
);
INSERT INTO public.ref_size_bands (code, label, min_staff, sort_order) VALUES
  ('1-9', '1-9 employees', 1, 1),
  ('10-19', '10-19 employees', 10, 2),
  ('20-49', '20-49 employees', 20, 3),
  ('50-99', '50-99 employees', 50, 4),
  ('100-299', '100-299 employees', 100, 5),
  ('300-499', '300-499 employees', 300, 6),
  ('500+', '500+ employees', 500, 7)
ON CONFLICT (code) DO UPDATE SET label = EXCLUDED.label, min_staff = EXCLUDED.min_staff, sort_order = EXCLUDED.sort_order;

CREATE TABLE IF NOT EXISTS public.ref_industries (
  code  text PRIMARY KEY,
  label text NOT NULL
);
INSERT INTO public.ref_industries (code, label) VALUES
  ('Information Technology', 'Information Technology'),
  ('Manufacturing', 'Manufacturing'),
  ('Retail & E-commerce', 'Retail & E-commerce'),
  ('Healthcare', 'Healthcare'),
  ('Financial Services', 'Financial Services (BFSI)'),
  ('Education', 'Education'),
  ('Hospitality', 'Hospitality'),
  ('Construction', 'Construction'),
  ('Logistics & Transportation', 'Logistics & Transportation'),
  ('Professional Services', 'Professional Services'),
  ('Real Estate', 'Real Estate'),
  ('Media & Entertainment', 'Media & Entertainment'),
  ('Agriculture', 'Agriculture & Allied'),
  ('Pharmaceuticals', 'Pharmaceuticals'),
  ('Textiles', 'Textiles & Apparel'),
  ('Other', 'Other')
ON CONFLICT (code) DO UPDATE SET label = EXCLUDED.label;

-- contacts ------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.contacts (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email                 extensions.citext NOT NULL UNIQUE,
  full_name             text,
  phone                 text CHECK (phone IS NULL OR phone ~ '^91[6-9][0-9]{9}$'),
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  last_seen_at          timestamptz NOT NULL DEFAULT now(),
  deletion_requested_at timestamptz
);
COMMENT ON TABLE public.contacts IS 'One row per person (email, case-insensitive). PII. Service role only.';
COMMENT ON COLUMN public.contacts.phone IS 'Indian mobile as 91XXXXXXXXXX (same form as assessment_entitlements.phone).';

-- organizations ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organizations (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                  text,
  name_key              text GENERATED ALWAYS AS (lower(btrim(name))) STORED,
  state                 text,
  size_band             text,   -- as submitted
  size_band_code        text REFERENCES public.ref_size_bands(code),
  industry              text,   -- as submitted
  industry_code         text REFERENCES public.ref_industries(code),
  created_by_contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);
COMMENT ON TABLE public.organizations IS
  'The business being assessed. One per (creating contact, name); anonymous submissions get their own row. Service role only.';
CREATE UNIQUE INDEX IF NOT EXISTS uq_organizations_contact_name
  ON public.organizations (created_by_contact_id, name_key)
  WHERE created_by_contact_id IS NOT NULL AND name_key IS NOT NULL AND name_key <> '';
CREATE INDEX IF NOT EXISTS idx_organizations_industry_size_state
  ON public.organizations (industry_code, size_band_code, state);

-- org_members -------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.org_members (
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  contact_id      uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  role            text NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'partner', 'hr', 'other')),
  created_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, contact_id)
);
CREATE INDEX IF NOT EXISTS idx_org_members_contact ON public.org_members (contact_id);

-- consents ----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.consents (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contact_id     uuid NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  purpose        text NOT NULL CHECK (purpose IN
                   ('terms', 'privacy_policy', 'marketing', 'deadline_reminders', 'lead_followup', 'report_delivery')),
  policy_version text NOT NULL,
  granted_at     timestamptz NOT NULL DEFAULT now(),
  withdrawn_at   timestamptz,
  source         text NOT NULL,  -- e.g. 'pf_calculator', 'register', 'backfill:users'
  ip_hash        text,           -- sha256 of the IP, never the raw IP
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_consents_contact_purpose ON public.consents (contact_id, purpose, granted_at DESC);

-- updated_at triggers -------------------------------------------------------------
DROP TRIGGER IF EXISTS contacts_updated_at ON public.contacts;
CREATE TRIGGER contacts_updated_at BEFORE UPDATE ON public.contacts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS organizations_updated_at ON public.organizations;
CREATE TRIGGER organizations_updated_at BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Link columns on existing tables ---------------------------------------------------
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['assessments', 'posh_assessments', 'auto_dealer_assessments', 'assessment_entitlements'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL', t);
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (contact_id) WHERE contact_id IS NOT NULL', 'idx_' || t || '_contact_id', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (organization_id) WHERE organization_id IS NOT NULL', 'idx_' || t || '_organization_id', t);
  END LOOP;
  FOREACH t IN ARRAY ARRAY['leads', 'feedback', 'suggestions', 'expert_call_requests', 'report_preparers'] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS contact_id uuid REFERENCES public.contacts(id) ON DELETE SET NULL', t);
    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (contact_id) WHERE contact_id IS NOT NULL', 'idx_' || t || '_contact_id', t);
  END LOOP;
END $$;

-- Access: service role only; reference tables readable like the others.
ALTER TABLE public.contacts       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_members    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consents       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_size_bands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ref_industries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.contacts, public.organizations, public.org_members, public.consents FROM anon, authenticated;
GRANT ALL ON public.contacts, public.organizations, public.org_members, public.consents,
             public.ref_size_bands, public.ref_industries TO service_role;
GRANT SELECT ON public.ref_size_bands, public.ref_industries TO anon, authenticated;
DROP POLICY IF EXISTS "Public read size bands" ON public.ref_size_bands;
CREATE POLICY "Public read size bands" ON public.ref_size_bands FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Public read industries" ON public.ref_industries;
CREATE POLICY "Public read industries" ON public.ref_industries FOR SELECT TO anon, authenticated USING (true);

-- ---------------------------------------------------------------------------
-- Rollback (run manually, after the backfill rollback):
--   ALTER TABLE public.<each table above> DROP COLUMN contact_id[, DROP COLUMN organization_id];
--   DROP TABLE public.consents, public.org_members, public.organizations, public.contacts,
--     public.ref_industries, public.ref_size_bands;
-- ---------------------------------------------------------------------------
