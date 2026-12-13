-- GST Compliance Health Check: the 8th paid assessment type.
--
-- assessments.assessment_type references ref_assessment_types (FK, see
-- 20261130000800), so this row MUST exist before the app code that writes
-- 'gst_compliance' is deployed, or every GST submission fails the FK.
-- Keep in step with ASSESSMENT_TYPES (tests/unit/assessment-types-seed.test.ts).
--
-- Idempotent.

INSERT INTO public.ref_assessment_types (code, display_name, kind, is_paid, row_table) VALUES
  ('gst_compliance', 'GST Compliance Health Check', 'assessment', true, 'assessments')
ON CONFLICT (code) DO UPDATE SET
  display_name = EXCLUDED.display_name, kind = EXCLUDED.kind, is_paid = EXCLUDED.is_paid, row_table = EXCLUDED.row_table;

-- Rollback (only if no assessments row uses the type):
--   DELETE FROM public.ref_assessment_types WHERE code = 'gst_compliance';
