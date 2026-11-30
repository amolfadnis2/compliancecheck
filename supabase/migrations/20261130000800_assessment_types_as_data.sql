-- Step 8: assessment types are rows, not an enum + CHECK constraint.
--
-- Before: assessments.assessment_type was the product_type ENUM *and* had a
-- CHECK constraint, so adding a type took two DDL changes — and failed
-- silently twice (food_business, state_wise_compliance: inserts rejected for
-- months). posh and auto_dealer were never valid there at all, and
-- penalty_exposure (the penalty calculator's write) was rejected.
--
-- After: public.ref_assessment_types holds every type. assessments and the
-- other tables that carry an assessment_type reference it with a foreign
-- key, so a new type is one INSERT, and an unknown type fails loudly.
-- Keep the seed in step with ASSESSMENT_TYPES (tests/unit/assessment-types-seed.test.ts).
--
-- Idempotent. Rollback at the bottom.

CREATE TABLE IF NOT EXISTS public.ref_assessment_types (
  code         text PRIMARY KEY,
  display_name text NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('assessment', 'calculator', 'legacy')),
  is_paid      boolean NOT NULL DEFAULT false,
  row_table    text NOT NULL DEFAULT 'assessments'
               CHECK (row_table IN ('assessments', 'posh_assessments', 'auto_dealer_assessments'))
);

INSERT INTO public.ref_assessment_types (code, display_name, kind, is_paid, row_table) VALUES
  ('statutory_health',      'Statutory Health Check',                 'assessment', true,  'assessments'),
  ('labour_code',           'Labour Code Readiness',                  'assessment', true,  'assessments'),
  ('dpdp',                  'DPDP Gap Assessment',                    'assessment', true,  'assessments'),
  ('state_wise_compliance', 'State-Wise Compliance Check',            'assessment', true,  'assessments'),
  ('food_business',         'Restaurant & Food Business Compliance',  'assessment', true,  'assessments'),
  ('posh',                  'POSH Act 2013 Compliance',               'assessment', true,  'posh_assessments'),
  ('auto_dealer',           'Auto Dealer Compliance Assessment',      'assessment', true,  'auto_dealer_assessments'),
  ('ctc_calculator',        'CTC Calculator',                         'calculator', false, 'assessments'),
  ('gratuity_calculator',   'Gratuity Calculator',                    'calculator', false, 'assessments'),
  ('penalty_exposure',      'Compliance Penalty Exposure Calculator', 'calculator', false, 'assessments'),
  ('document',              'Document (legacy)',                      'legacy',     false, 'assessments'),
  ('labor_code',            'Labour Code (legacy spelling)',          'legacy',     false, 'assessments')
ON CONFLICT (code) DO UPDATE SET
  display_name = EXCLUDED.display_name, kind = EXCLUDED.kind, is_paid = EXCLUDED.is_paid, row_table = EXCLUDED.row_table;

-- POSH rows were written with the old 'posh_compliance' default.
ALTER TABLE public.posh_assessments ALTER COLUMN assessment_type SET DEFAULT 'posh';
UPDATE public.posh_assessments SET assessment_type = 'posh' WHERE assessment_type = 'posh_compliance';

-- Any other value already stored becomes a legacy row, so the FKs below
-- cannot fail on existing data.
INSERT INTO public.ref_assessment_types (code, display_name, kind)
SELECT DISTINCT v, v, 'legacy' FROM (
  SELECT assessment_type::text AS v FROM public.assessments
  UNION SELECT assessment_type FROM public.posh_assessments
  UNION SELECT assessment_type FROM public.assessment_entitlements
  UNION SELECT assessment_type FROM public.feedback
  UNION SELECT assessment_type FROM public.expert_call_requests
  UNION SELECT assessment_type FROM public.promo_redemptions
) s
WHERE v IS NOT NULL
ON CONFLICT (code) DO NOTHING;

-- assessments.assessment_type: enum -> text + FK (drop the CHECK first: it casts the enum).
ALTER TABLE public.assessments DROP CONSTRAINT IF EXISTS assessments_assessment_type_check;
ALTER TABLE public.assessments ALTER COLUMN assessment_type TYPE text USING assessment_type::text;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['assessments', 'posh_assessments', 'assessment_entitlements', 'feedback', 'expert_call_requests', 'promo_redemptions'] LOOP
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = t || '_assessment_type_fkey' AND conrelid = ('public.' || t)::regclass) THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (assessment_type) REFERENCES public.ref_assessment_types(code) ON UPDATE CASCADE',
        t, t || '_assessment_type_fkey');
    END IF;
  END LOOP;
END $$;

ALTER TABLE public.ref_assessment_types ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.ref_assessment_types TO anon, authenticated;
GRANT ALL ON public.ref_assessment_types TO service_role;
DROP POLICY IF EXISTS "Public read assessment types" ON public.ref_assessment_types;
CREATE POLICY "Public read assessment types" ON public.ref_assessment_types FOR SELECT TO anon, authenticated USING (true);

-- ---------------------------------------------------------------------------
-- Rollback (run manually):
--   ALTER TABLE <each table above> DROP CONSTRAINT <table>_assessment_type_fkey;
--   ALTER TABLE public.assessments ALTER COLUMN assessment_type TYPE public.product_type
--     USING assessment_type::public.product_type;   -- fails if posh/penalty rows exist
--   DROP TABLE public.ref_assessment_types;
-- The product_type enum is left in place (payments still uses it).
-- ---------------------------------------------------------------------------
