-- Step 5 backfill: fill contacts / organizations / org_members / consents from
-- the existing rows and link every table to them. Also re-homes assessments
-- that were parked on the anonymous sentinel user although their JSON carries
-- an email that has a users row.
--
-- Idempotent: only fills NULL links, inserts with ON CONFLICT DO NOTHING.
-- Data volume at 2026-11-30 is ~100 rows, so a simple loop is fine.

-- Helpers (dropped at the end) -------------------------------------------------
CREATE OR REPLACE FUNCTION pg_temp.norm_email(e text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE WHEN lower(btrim(e)) ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN lower(btrim(e)) END
$$;
CREATE OR REPLACE FUNCTION pg_temp.norm_phone(p text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT CASE
    WHEN regexp_replace(coalesce(p, ''), '\D', '', 'g') ~ '^[6-9][0-9]{9}$' THEN '91' || regexp_replace(p, '\D', '', 'g')
    WHEN regexp_replace(coalesce(p, ''), '\D', '', 'g') ~ '^91[6-9][0-9]{9}$' THEN regexp_replace(p, '\D', '', 'g')
  END
$$;
CREATE OR REPLACE FUNCTION pg_temp.nz(t text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
  SELECT nullif(btrim(t), '')
$$;
-- The contact / company profile an assessments row carries, wherever it is.
CREATE OR REPLACE FUNCTION pg_temp.ud(a public.assessments) RETURNS jsonb LANGUAGE sql STABLE AS $$
  SELECT coalesce(a.user_details, '{}'::jsonb) || coalesce(a.responses -> 'userDetails', '{}'::jsonb)
$$;

-- 1. contacts ----------------------------------------------------------------------
WITH src AS (
  SELECT pg_temp.norm_email(email) AS email, pg_temp.nz(full_name) AS full_name, pg_temp.norm_phone(phone) AS phone,
         coalesce(updated_at, created_at, now()) AS seen_at
    FROM public.users
   WHERE id <> '00000000-0000-0000-0000-000000000000'
  UNION ALL
  SELECT pg_temp.norm_email(coalesce(pg_temp.ud(a) ->> 'email', pg_temp.ud(a) ->> 'contactEmail')),
         pg_temp.nz(coalesce(pg_temp.ud(a) ->> 'fullName', pg_temp.ud(a) ->> 'contactName')),
         pg_temp.norm_phone(coalesce(pg_temp.ud(a) ->> 'phone', pg_temp.ud(a) ->> 'phoneNumber')),
         coalesce(a.created_at, now())
    FROM public.assessments a
  UNION ALL
  SELECT pg_temp.norm_email(email), pg_temp.nz(full_name), pg_temp.norm_phone(phone), coalesce(created_at, now()) FROM public.posh_assessments
  UNION ALL
  SELECT pg_temp.norm_email(user_email), pg_temp.nz(full_name), pg_temp.norm_phone(phone), created_at FROM public.auto_dealer_assessments
  UNION ALL
  SELECT pg_temp.norm_email(email::text), pg_temp.nz(name), NULL, coalesce(created_at, now()) FROM public.leads
  UNION ALL
  SELECT pg_temp.norm_email(email::text), pg_temp.nz(preparer_name), pg_temp.norm_phone(phone), updated_at FROM public.report_preparers
  UNION ALL
  SELECT pg_temp.norm_email(email), NULL, pg_temp.norm_phone(phone), created_at FROM public.assessment_entitlements
  UNION ALL
  SELECT pg_temp.norm_email(email), pg_temp.nz(name), pg_temp.norm_phone(phone), coalesce(created_at, now()) FROM public.suggestions
  UNION ALL
  SELECT pg_temp.norm_email(email), NULL, NULL, created_at FROM public.expert_call_requests
),
latest AS (
  SELECT email,
         (array_agg(full_name ORDER BY seen_at DESC) FILTER (WHERE full_name IS NOT NULL))[1] AS full_name,
         (array_agg(phone ORDER BY seen_at DESC) FILTER (WHERE phone IS NOT NULL))[1] AS phone,
         min(seen_at) AS first_seen, max(seen_at) AS last_seen
    FROM src
   WHERE email IS NOT NULL AND email <> 'anonymous@compliancecheck.local'
   GROUP BY email
)
INSERT INTO public.contacts (email, full_name, phone, created_at, last_seen_at)
SELECT email, full_name, phone, first_seen, last_seen FROM latest
ON CONFLICT (email) DO NOTHING;

-- 2. link contact_id ------------------------------------------------------------------
UPDATE public.assessments a SET contact_id = c.id
  FROM public.contacts c
 WHERE a.contact_id IS NULL
   AND c.email = pg_temp.norm_email(coalesce(pg_temp.ud(a) ->> 'email', pg_temp.ud(a) ->> 'contactEmail'));
-- rows whose JSON has no email but whose user row does
UPDATE public.assessments a SET contact_id = c.id
  FROM public.users u JOIN public.contacts c ON c.email = pg_temp.norm_email(u.email)
 WHERE a.contact_id IS NULL AND a.user_id = u.id AND u.id <> '00000000-0000-0000-0000-000000000000';
UPDATE public.posh_assessments t SET contact_id = c.id FROM public.contacts c
 WHERE t.contact_id IS NULL AND c.email = pg_temp.norm_email(t.email);
UPDATE public.auto_dealer_assessments t SET contact_id = c.id FROM public.contacts c
 WHERE t.contact_id IS NULL AND c.email = pg_temp.norm_email(t.user_email);
UPDATE public.assessment_entitlements t SET contact_id = c.id FROM public.contacts c
 WHERE t.contact_id IS NULL AND c.email = pg_temp.norm_email(t.email);
UPDATE public.leads t SET contact_id = c.id FROM public.contacts c
 WHERE t.contact_id IS NULL AND c.email = pg_temp.norm_email(t.email::text);
UPDATE public.report_preparers t SET contact_id = c.id FROM public.contacts c
 WHERE t.contact_id IS NULL AND c.email = pg_temp.norm_email(t.email::text);
UPDATE public.suggestions t SET contact_id = c.id FROM public.contacts c
 WHERE t.contact_id IS NULL AND c.email = pg_temp.norm_email(t.email);
UPDATE public.expert_call_requests t SET contact_id = c.id FROM public.contacts c
 WHERE t.contact_id IS NULL AND c.email = pg_temp.norm_email(t.email);
UPDATE public.feedback f SET contact_id = a.contact_id FROM public.assessments a
 WHERE f.contact_id IS NULL AND f.assessment_id = a.id AND a.contact_id IS NOT NULL;

-- 3. re-home assessments parked on the anonymous sentinel user ---------------------------
UPDATE public.assessments a SET user_id = u.id
  FROM public.users u
 WHERE a.user_id = '00000000-0000-0000-0000-000000000000'
   AND u.id <> '00000000-0000-0000-0000-000000000000'
   AND pg_temp.norm_email(u.email) = pg_temp.norm_email(coalesce(pg_temp.ud(a) ->> 'email', pg_temp.ud(a) ->> 'contactEmail'));

-- 4. organizations + org_members ---------------------------------------------------------
DO $$
DECLARE
  r record;
  v_org uuid;
  v_role text;
BEGIN
  FOR r IN
    SELECT 'assessments' AS tbl, a.id, a.contact_id, a.submission_mode, a.created_at,
           pg_temp.nz(pg_temp.ud(a) ->> 'companyName') AS name,
           pg_temp.nz(pg_temp.ud(a) ->> 'state') AS state,
           pg_temp.nz(pg_temp.ud(a) ->> 'employeeCount') AS size_band,
           pg_temp.nz(pg_temp.ud(a) ->> 'industry') AS industry
      FROM public.assessments a WHERE a.organization_id IS NULL
    UNION ALL
    SELECT 'posh_assessments', p.id, p.contact_id, p.submission_mode, p.created_at,
           pg_temp.nz(p.company_name),
           pg_temp.nz(coalesce(p.assessment_profile ->> 'state', p.applicability_responses ->> 'state')),
           pg_temp.nz(p.assessment_profile ->> 'employeeCount'),
           pg_temp.nz(p.assessment_profile ->> 'industry')
      FROM public.posh_assessments p WHERE p.organization_id IS NULL
    UNION ALL
    SELECT 'auto_dealer_assessments', d.id, d.contact_id, d.submission_mode, d.created_at,
           pg_temp.nz(d.company_name),
           pg_temp.nz(d.applicability_profile ->> 'state'),
           pg_temp.nz(d.applicability_profile ->> 'employeeCount'),
           'Automotive dealership'
      FROM public.auto_dealer_assessments d WHERE d.organization_id IS NULL
    ORDER BY created_at
  LOOP
    -- Nothing to describe the business: leave unlinked.
    IF r.name IS NULL AND r.state IS NULL AND r.size_band IS NULL AND r.industry IS NULL THEN
      CONTINUE;
    END IF;

    v_org := NULL;
    IF r.contact_id IS NOT NULL AND r.name IS NOT NULL THEN
      SELECT o.id INTO v_org FROM public.organizations o
       WHERE o.created_by_contact_id = r.contact_id AND o.name_key = lower(btrim(r.name));
    END IF;

    IF v_org IS NULL THEN
      INSERT INTO public.organizations (name, state, size_band, industry, created_by_contact_id, created_at)
      VALUES (r.name, r.state, r.size_band, r.industry, r.contact_id, coalesce(r.created_at, now()))
      RETURNING id INTO v_org;
    ELSE
      -- later submissions refresh the profile
      UPDATE public.organizations SET
        state = coalesce(r.state, state), size_band = coalesce(r.size_band, size_band), industry = coalesce(r.industry, industry)
      WHERE id = v_org;
    END IF;

    EXECUTE format('UPDATE public.%I SET organization_id = $1 WHERE id = $2', r.tbl) USING v_org, r.id;

    IF r.contact_id IS NOT NULL THEN
      v_role := CASE WHEN r.submission_mode = 'self' THEN 'owner' ELSE 'partner' END;
      INSERT INTO public.org_members (organization_id, contact_id, role) VALUES (v_org, r.contact_id, v_role)
      ON CONFLICT (organization_id, contact_id) DO NOTHING;
    END IF;
  END LOOP;
END $$;

-- Normalised codes (same mapping as src/lib/persistence/identity.ts)
UPDATE public.organizations o SET size_band_code = b.code
  FROM public.ref_size_bands b
 WHERE o.size_band_code IS NULL AND regexp_replace(lower(btrim(o.size_band)), '\s*employees$', '') = lower(b.code);
UPDATE public.organizations o SET industry_code = i.code
  FROM public.ref_industries i
 WHERE o.industry_code IS NULL AND lower(btrim(o.industry)) IN (lower(i.code), lower(i.label));

-- Entitlements inherit their assessment's links.
UPDATE public.assessment_entitlements e SET
    contact_id = coalesce(e.contact_id, x.contact_id),
    organization_id = coalesce(e.organization_id, x.organization_id)
  FROM (
    SELECT id::text AS id, contact_id, organization_id FROM public.assessments
    UNION ALL SELECT id::text, contact_id, organization_id FROM public.posh_assessments
    UNION ALL SELECT id::text, contact_id, organization_id FROM public.auto_dealer_assessments
  ) x
 WHERE x.id = e.assessment_id AND (e.contact_id IS NULL OR e.organization_id IS NULL);

-- 5. consents ---------------------------------------------------------------------------------
INSERT INTO public.consents (contact_id, purpose, policy_version, granted_at, withdrawn_at, source)
SELECT l.contact_id, 'lead_followup', l.consent_text_version, l.consent_at, l.withdrawn_at, 'backfill:leads:' || l.id
  FROM public.leads l
 WHERE l.contact_id IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM public.consents c WHERE c.source = 'backfill:leads:' || l.id);

INSERT INTO public.consents (contact_id, purpose, policy_version, granted_at, source)
SELECT c.id, 'marketing', coalesce(u.consent_version, 'unknown'), coalesce(u.consent_timestamp, u.created_at, now()), 'backfill:users:' || u.id
  FROM public.users u JOIN public.contacts c ON c.email = pg_temp.norm_email(u.email)
 WHERE u.marketing_consent IS TRUE
   AND NOT EXISTS (SELECT 1 FROM public.consents x WHERE x.source = 'backfill:users:' || u.id);

INSERT INTO public.consents (contact_id, purpose, policy_version, granted_at, source)
SELECT c.id,
       CASE cl.consent_type WHEN 'terms_of_service' THEN 'terms' WHEN 'privacy_policy' THEN 'privacy_policy' ELSE 'marketing' END,
       coalesce(cl.policy_version, 'unknown'), coalesce(cl.created_at, now()), 'backfill:consent_logs:' || cl.id
  FROM public.consent_logs cl
  JOIN public.users u ON u.id = cl.user_id
  JOIN public.contacts c ON c.email = pg_temp.norm_email(u.email)
 WHERE cl.consent_given IS TRUE
   AND cl.consent_type IN ('terms_of_service', 'privacy_policy', 'marketing')
   AND NOT EXISTS (SELECT 1 FROM public.consents x WHERE x.source = 'backfill:consent_logs:' || cl.id);

-- ---------------------------------------------------------------------------
-- Rollback (run manually): set every contact_id / organization_id link back to
-- NULL, then DELETE FROM consents, org_members, organizations, contacts.
-- The sentinel re-homing (section 3) is not reversed: those rows belong to
-- the users row matching their own email.
-- ---------------------------------------------------------------------------
