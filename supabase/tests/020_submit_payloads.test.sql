-- Step 3 checks: the exact row shapes the submit routes write now succeed.
-- Runs as service_role (the API routes' client). Rolled back.
\set ON_ERROR_STOP 1
BEGIN;
SET LOCAL ROLE service_role;

INSERT INTO public.users (id, email, full_name) VALUES ('00000000-0000-0000-0000-000000000000', 'anonymous@compliancecheck.local', 'Anonymous User');
INSERT INTO public.users (id, email, full_name, company_name, industry_type, employee_count, registered_state, is_deleted, marketing_consent)
  VALUES ('44444444-4444-4444-4444-444444444444', 'owner@example.com', '', 'Acme', 'Information Technology', '10-19', 'Maharashtra', false, false);

-- companies: values the UI actually sends
INSERT INTO public.companies (user_id, company_name, industry_type, employee_count, registered_state)
  VALUES ('44444444-4444-4444-4444-444444444444', 'Acme', 'Information Technology', '10-19', 'Maharashtra');

-- dpdp-submit (anonymous: user_id = sentinel)
INSERT INTO public.assessments (user_id, user_details, assessment_type, status, responses, overall_score, category_scores, maturity_level, risk_multipliers, action_items)
  VALUES ('00000000-0000-0000-0000-000000000000', '{"state":"Maharashtra"}', 'dpdp', 'completed', '{}', 0, '[]', 'initial', '{}', '[]');

-- statutory / labour / state-wise / food / calculators
INSERT INTO public.assessments (user_id, company_id, payment_id, assessment_type, status, responses, overall_score, category_scores, action_items, started_at, completed_at)
  VALUES ('44444444-4444-4444-4444-444444444444', NULL, NULL, 'statutory_health', 'completed', '{"answers":{}}', 50, '{}', '[]', now(), now());
INSERT INTO public.assessments (user_id, assessment_type, status, responses, overall_score, category_scores, action_items, completed_at)
  VALUES ('44444444-4444-4444-4444-444444444444', 'state_wise_compliance', 'completed', '{}', 0, '{}', '[]', now());
INSERT INTO public.assessments (user_id, assessment_type, status, responses) VALUES ('44444444-4444-4444-4444-444444444444', 'food_business', 'completed', '{}');
INSERT INTO public.assessments (user_id, assessment_type, status, responses) VALUES ('44444444-4444-4444-4444-444444444444', 'gratuity_calculator', 'completed', '{}');

-- getReportOwner / send-report select
SELECT assessment_type, responses, user_details FROM public.assessments LIMIT 1;

ROLLBACK;
