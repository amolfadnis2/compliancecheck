-- Step 7: analysable answers and findings.
--
--   assessment_answers  one row per (assessment, question): no PII, so
--                       "which gaps are most common by industry / size /
--                       state" is a join, not JSON parsing.
--   findings            one row per gap the report lists (same source as the
--                       PDF action plan: the report adapters), with a status
--                       so remediation can be tracked — the Compliance
--                       Workspace starts here.
--
-- assessment_ref points at assessments, posh_assessments or
-- auto_dealer_assessments (named by assessment_table); there is no FK because
-- the target table varies. The JSON columns on the assessment rows stay as
-- they are (dual-write). Service role only. Backfill: 20261130000610.
-- Idempotent. Rollback: DROP TABLE public.findings, public.assessment_answers.

CREATE TABLE IF NOT EXISTS public.assessment_answers (
  assessment_ref       uuid NOT NULL,
  assessment_table     text NOT NULL CHECK (assessment_table IN ('assessments', 'posh_assessments', 'auto_dealer_assessments')),
  assessment_type      text NOT NULL,
  question_id          text NOT NULL,
  answer               text NOT NULL,
  question_set_version text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (assessment_ref, question_id)
);
CREATE INDEX IF NOT EXISTS idx_answers_type_question ON public.assessment_answers (assessment_type, question_id, answer);

CREATE TABLE IF NOT EXISTS public.findings (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_ref    uuid NOT NULL,
  assessment_table  text NOT NULL CHECK (assessment_table IN ('assessments', 'posh_assessments', 'auto_dealer_assessments')),
  assessment_type   text NOT NULL,
  organization_id   uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  question_id       text NOT NULL,
  severity          text NOT NULL CHECK (severity IN ('critical', 'high', 'medium', 'low')),
  title             text,
  category          text,
  status            text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'fixed', 'not_applicable')),
  owner_contact_id  uuid REFERENCES public.contacts(id) ON DELETE SET NULL,
  due_date          date,
  evidence_url      text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (assessment_ref, question_id)
);
CREATE INDEX IF NOT EXISTS idx_findings_org_status ON public.findings (organization_id, status) WHERE organization_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_findings_type_question ON public.findings (assessment_type, question_id);

DROP TRIGGER IF EXISTS assessment_answers_updated_at ON public.assessment_answers;
CREATE TRIGGER assessment_answers_updated_at BEFORE UPDATE ON public.assessment_answers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
DROP TRIGGER IF EXISTS findings_updated_at ON public.findings;
CREATE TRIGGER findings_updated_at BEFORE UPDATE ON public.findings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.assessment_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.findings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.assessment_answers, public.findings FROM anon, authenticated;
GRANT ALL ON public.assessment_answers, public.findings TO service_role;
