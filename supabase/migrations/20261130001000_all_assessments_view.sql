-- Step 10: one analytics shape across the three assessment tables.
--
-- CLAUDE.md §13/§14 keep POSH and Auto Dealer in their own tables; that does
-- not change here. This view only gives admin stats and benchmarks a single
-- shape to read, resolving contact / company profile in priority order:
-- contacts/organizations (from 20261130000400) -> the row's own JSON ->
-- the legacy users row. The anonymous sentinel user's email is never shown.
--
-- security_invoker: the view runs with the caller's rights, and only the
-- service role may select it. Idempotent (CREATE OR REPLACE).

CREATE OR REPLACE VIEW public.all_assessments WITH (security_invoker = true) AS
SELECT
  'assessments'::text                     AS source_table,
  a.id,
  a.assessment_type::text                 AS assessment_type,
  a.status::text                          AS status,
  a.overall_score,
  a.created_at,
  a.completed_at,
  a.submission_mode,
  a.preparer_id,
  a.contact_id,
  a.organization_id,
  a.question_set_version,
  a.scoring_version,
  a.channel,
  coalesce(c.email::text, ud ->> 'email', ud ->> 'contactEmail', nullif(u.email, 'anonymous@compliancecheck.local')) AS email,
  coalesce(c.full_name, ud ->> 'fullName', ud ->> 'contactName', nullif(nullif(u.full_name, ''), 'Anonymous User'))  AS full_name,
  coalesce(o.name, ud ->> 'companyName', u.company_name)                       AS company_name,
  coalesce(o.state, ud ->> 'state', u.registered_state)                        AS state,
  coalesce(o.industry_code, o.industry, ud ->> 'industry', u.industry_type)    AS industry,
  coalesce(o.size_band_code, o.size_band, ud ->> 'employeeCount', u.employee_count) AS employee_count
FROM public.assessments a
LEFT JOIN public.users u ON u.id = a.user_id
LEFT JOIN public.contacts c ON c.id = a.contact_id
LEFT JOIN public.organizations o ON o.id = a.organization_id
CROSS JOIN LATERAL (
  SELECT coalesce(a.user_details, '{}'::jsonb) || coalesce(a.responses -> 'userDetails', '{}'::jsonb) AS ud
) x

UNION ALL
SELECT
  'posh_assessments', p.id, 'posh',
  CASE WHEN p.completed IS FALSE THEN 'in_progress' ELSE 'completed' END,
  p.overall_score, p.created_at, p.created_at,
  p.submission_mode, p.preparer_id, p.contact_id, p.organization_id,
  p.question_set_version, p.scoring_version, p.channel,
  coalesce(c.email::text, p.email),
  coalesce(c.full_name, p.full_name),
  coalesce(o.name, p.company_name),
  coalesce(o.state, p.assessment_profile ->> 'state'),
  coalesce(o.industry_code, o.industry, p.assessment_profile ->> 'industry'),
  coalesce(o.size_band_code, o.size_band, p.assessment_profile ->> 'employeeCount')
FROM public.posh_assessments p
LEFT JOIN public.contacts c ON c.id = p.contact_id
LEFT JOIN public.organizations o ON o.id = p.organization_id

UNION ALL
SELECT
  'auto_dealer_assessments', d.id, 'auto_dealer',
  CASE WHEN d.overall_score IS NULL THEN 'in_progress' ELSE 'completed' END,
  d.overall_score, d.created_at,
  CASE WHEN d.overall_score IS NULL THEN NULL ELSE d.updated_at END,
  d.submission_mode, d.preparer_id, d.contact_id, d.organization_id,
  d.question_set_version, d.scoring_version, d.channel,
  coalesce(c.email::text, d.user_email),
  coalesce(c.full_name, d.full_name),
  coalesce(o.name, d.company_name),
  coalesce(o.state, d.applicability_profile ->> 'state'),
  coalesce(o.industry_code, o.industry),
  coalesce(o.size_band_code, o.size_band, d.applicability_profile ->> 'employeeCount')
FROM public.auto_dealer_assessments d
LEFT JOIN public.contacts c ON c.id = d.contact_id
LEFT JOIN public.organizations o ON o.id = d.organization_id;

COMMENT ON VIEW public.all_assessments IS
  'Every assessment (assessments + posh_assessments + auto_dealer_assessments) in one shape, for admin stats and benchmarks. Contains PII. Service role only.';

REVOKE ALL ON public.all_assessments FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.all_assessments TO service_role;
