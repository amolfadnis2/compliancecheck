-- =============================================================================
-- PRODUCTION SCHEMA BASELINE — public schema of project jnzxzqfstfttjnimruje
-- as of 2026-11-30, rebuilt from the live catalog (pg_catalog / pg_policies).
--
-- This is DOCUMENTATION + the starting point for local tests
-- (supabase/tests/run.sh). It is deliberately NOT in supabase/migrations/:
-- production already has all of this, and the files in supabase/migrations/
-- dated before 2026-11-30 do NOT reproduce it (see
-- docs/supabase-migration-drift-2026-11-30.md). A fresh database =
-- this file + every supabase/migrations/20261130* file onward.
--
-- Not captured here (Supabase-managed): grants (anon/authenticated have ALL on
-- every public table at this date), storage bucket rows, auth schema.
-- =============================================================================

-- Enums ----------------------------------------------------------------------
CREATE TYPE public.assessment_status AS ENUM ('paid', 'in_progress', 'completed');
CREATE TYPE public.employee_count AS ENUM ('1-10', '11-50', '51-100', '101-500', '500+');
CREATE TYPE public.entity_type AS ENUM ('pvt_ltd', 'llp', 'proprietorship', 'partnership', 'opc');
CREATE TYPE public.industry_type AS ENUM ('it', 'manufacturing', 'retail', 'healthcare', 'fintech', 'other');
CREATE TYPE public.payment_status AS ENUM ('created', 'paid', 'failed', 'refunded');
CREATE TYPE public.product_type AS ENUM ('statutory_health', 'labor_code', 'dpdp', 'document', 'labour_code', 'ctc_calculator', 'gratuity_calculator', 'state_wise_compliance', 'food_business');

-- Tables ---------------------------------------------------------------------
CREATE TABLE public.assessment_entitlements (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  assessment_id text NOT NULL,
  assessment_type text NOT NULL,
  amount_paise integer DEFAULT 0 NOT NULL,
  currency text DEFAULT 'INR'::text NOT NULL,
  gst_amount integer,
  status text DEFAULT 'initiated'::text NOT NULL,
  payment_method text,
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_signature text,
  promo_code text,
  email text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  paid_at timestamp with time zone,
  refund_requested_at timestamp with time zone,
  refunded_at timestamp with time zone,
  submission_mode text DEFAULT 'self'::text NOT NULL,
  preparer_id uuid,
  phone text
);

CREATE TABLE public.assessments (
  id uuid DEFAULT uuid_generate_v4() NOT NULL,
  user_id uuid NOT NULL,
  company_id uuid,
  payment_id uuid,
  assessment_type public.product_type NOT NULL,
  status public.assessment_status DEFAULT 'paid'::public.assessment_status,
  responses jsonb DEFAULT '{}'::jsonb,
  overall_score integer,
  category_scores jsonb DEFAULT '{}'::jsonb,
  action_items jsonb DEFAULT '[]'::jsonb,
  report_url text,
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  submission_mode text DEFAULT 'self'::text NOT NULL,
  preparer_id uuid,
  prepared_by jsonb
);

CREATE TABLE public.auto_dealer_assessments (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_email text NOT NULL,
  email_verified boolean DEFAULT false NOT NULL,
  full_name text,
  phone text,
  company_name text,
  applicability_profile jsonb,
  responses jsonb DEFAULT '{}'::jsonb,
  phase_scores jsonb,
  gap_analysis jsonb,
  overall_score integer,
  compliance_status text,
  payment_status text DEFAULT 'pending'::text NOT NULL,
  razorpay_order_id text,
  razorpay_payment_id text,
  price_tier text,
  pdf_generated_at timestamp with time zone,
  labour_regime text DEFAULT 'new'::text NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  submission_mode text DEFAULT 'self'::text NOT NULL,
  preparer_id uuid,
  prepared_by jsonb
);

CREATE TABLE public.companies (
  id uuid DEFAULT uuid_generate_v4() NOT NULL,
  user_id uuid NOT NULL,
  company_name text NOT NULL,
  entity_type public.entity_type,
  gstin text,
  pan text,
  cin text,
  industry_type public.industry_type,
  employee_count public.employee_count,
  registered_state text,
  operating_states text[],
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.consent_logs (
  id uuid DEFAULT uuid_generate_v4() NOT NULL,
  user_id uuid,
  consent_type text NOT NULL,
  consent_given boolean NOT NULL,
  ip_address text,
  user_agent text,
  policy_version text,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.epf_interest_rates (
  fy text NOT NULL,
  rate numeric(5,3) NOT NULL,
  status text NOT NULL,
  cbt_meeting text,
  decided_on date,
  notified_on date,
  source_url text
);

CREATE TABLE public.events (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid NOT NULL,
  event_name text NOT NULL,
  properties jsonb DEFAULT '{}'::jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.expert_call_requests (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  assessment_id text NOT NULL,
  assessment_type text NOT NULL,
  email text NOT NULL,
  topic text,
  preferred_window text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.feedback (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid,
  assessment_id uuid,
  assessment_type text NOT NULL,
  nps_score integer NOT NULL,
  value_provided text,
  would_recommend text,
  ui_experience text,
  report_quality text,
  time_spent text,
  desired_features text[],
  additional_comments text,
  submitted_at timestamp with time zone DEFAULT now(),
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.gst_rates_by_hsn (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  hsn text NOT NULL,
  description text NOT NULL,
  vehicle_category text NOT NULL,
  rate numeric(5,2) NOT NULL,
  cess numeric(5,2) DEFAULT 0 NOT NULL,
  total_rate numeric(5,2) GENERATED ALWAYS AS (rate + cess) STORED,
  effective_from date NOT NULL,
  effective_to date,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.leads (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email extensions.citext NOT NULL,
  name text,
  company text,
  team_size_band text,
  purpose text,
  source text NOT NULL,
  consent_text_version text NOT NULL,
  consent_at timestamp with time zone NOT NULL,
  source_session_id uuid,
  withdrawn_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.otp_attempts (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email text NOT NULL,
  assessment_id uuid,
  otp_hash text NOT NULL,
  action text NOT NULL,
  ip_address text,
  expires_at timestamp with time zone NOT NULL,
  used boolean DEFAULT false NOT NULL,
  attempt_count integer DEFAULT 0 NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.payments (
  id uuid DEFAULT uuid_generate_v4() NOT NULL,
  user_id uuid NOT NULL,
  company_id uuid,
  razorpay_order_id text,
  razorpay_payment_id text,
  razorpay_signature text,
  amount integer NOT NULL,
  currency text DEFAULT 'INR'::text,
  gst_amount integer,
  product_type public.product_type NOT NULL,
  status public.payment_status DEFAULT 'created'::public.payment_status,
  invoice_number text,
  payment_method text,
  created_at timestamp with time zone DEFAULT now(),
  paid_at timestamp with time zone
);

CREATE TABLE public.pf_calc_saved (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid DEFAULT auth.uid() NOT NULL,
  name text NOT NULL,
  inputs jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.pf_calc_sessions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  user_id uuid,
  anon_id text,
  engine_version text,
  params_version text,
  salary_band text,
  inputs jsonb,
  results_summary jsonb,
  created_at timestamp with time zone DEFAULT now(),
  expires_at timestamp with time zone DEFAULT (now() + '180 days'::interval)
);

CREATE TABLE public.pf_calc_shares (
  slug text NOT NULL,
  inputs jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  expires_at timestamp with time zone DEFAULT (now() + '90 days'::interval)
);

CREATE TABLE public.posh_assessments (
  id uuid NOT NULL,
  assessment_type text DEFAULT 'posh_compliance'::text NOT NULL,
  company_name text,
  email text,
  phone text,
  full_name text,
  applicability_responses jsonb,
  compliance_responses jsonb,
  overall_score integer,
  risk_level text,
  category_scores jsonb,
  action_items jsonb,
  compliant_items jsonb,
  non_compliant_items jsonb,
  applicability_results jsonb,
  assessment_profile jsonb,
  completed boolean DEFAULT true,
  created_at timestamp with time zone DEFAULT now(),
  submission_mode text DEFAULT 'self'::text NOT NULL,
  preparer_id uuid,
  prepared_by jsonb
);

CREATE TABLE public.profiles (
  id uuid NOT NULL,
  email text,
  email_verified_at timestamp with time zone,
  full_name text,
  phone text,
  company_name text,
  state text,
  employee_count_range text,
  industry text,
  first_source text DEFAULT 'unknown'::text NOT NULL,
  sources_used text[] DEFAULT '{}'::text[] NOT NULL,
  lifecycle_stage text DEFAULT 'anonymous'::text NOT NULL,
  marketing_consent_at timestamp with time zone,
  deadline_reminders_consent_at timestamp with time zone,
  deletion_requested_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.promo_codes (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  code text NOT NULL,
  kind text DEFAULT 'full_waiver'::text NOT NULL,
  applies_to text[] DEFAULT '{all}'::text[] NOT NULL,
  max_uses integer,
  used_count integer DEFAULT 0 NOT NULL,
  expires_at timestamp with time zone,
  active boolean DEFAULT true NOT NULL,
  note text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.promo_redemptions (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  promo_code text NOT NULL,
  assessment_id text NOT NULL,
  assessment_type text NOT NULL,
  email text,
  redeemed_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.report_preparers (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email extensions.citext NOT NULL,
  firm_name text NOT NULL,
  preparer_name text NOT NULL,
  designation text NOT NULL,
  phone text,
  website text,
  city text,
  logo_path text,
  brand_color text,
  attested_at timestamp with time zone NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.state_pt_slabs (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  state_code text NOT NULL,
  slab_min integer NOT NULL,
  slab_max integer,
  monthly_tax integer NOT NULL,
  effective_from date NOT NULL,
  effective_to date,
  notes text,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.state_s_and_e (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  state_code text NOT NULL,
  state_name text NOT NULL,
  registration_window_days integer,
  max_hours_per_day integer,
  max_hours_per_week integer,
  weekly_off text,
  women_closing_time text,
  portal_url text,
  notes text,
  effective_from date,
  created_at timestamp with time zone DEFAULT now() NOT NULL
);

CREATE TABLE public.statutory_params (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  key text NOT NULL,
  value jsonb NOT NULL,
  effective_from date NOT NULL,
  effective_to date,
  status text DEFAULT 'in_force'::text NOT NULL,
  source_name text NOT NULL,
  source_ref text,
  source_url text,
  verified_at timestamp with time zone DEFAULT now() NOT NULL,
  notes text
);

CREATE TABLE public.suggestions (
  id uuid NOT NULL,
  suggestion text NOT NULL,
  category text,
  name text,
  email text,
  phone text,
  created_at timestamp with time zone DEFAULT now()
);

CREATE TABLE public.users (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  email text NOT NULL,
  full_name text NOT NULL,
  phone text,
  consent_timestamp timestamp with time zone,
  consent_version text,
  consent_ip text,
  marketing_consent boolean DEFAULT false,
  is_deleted boolean DEFAULT false,
  is_admin boolean DEFAULT false,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  company_name text,
  industry_type text,
  employee_count text,
  registered_state text
);

-- Primary keys, unique and check constraints --------------------------------
ALTER TABLE public.assessment_entitlements ADD CONSTRAINT assessment_entitlements_payment_method_check CHECK ((payment_method = ANY (ARRAY['razorpay'::text, 'waiver'::text])));
ALTER TABLE public.assessment_entitlements ADD CONSTRAINT assessment_entitlements_pkey PRIMARY KEY (id);
ALTER TABLE public.assessment_entitlements ADD CONSTRAINT assessment_entitlements_status_check CHECK ((status = ANY (ARRAY['initiated'::text, 'paid'::text, 'failed'::text, 'waived'::text, 'refund_requested'::text, 'refunded'::text])));
ALTER TABLE public.assessment_entitlements ADD CONSTRAINT assessment_entitlements_submission_mode_check CHECK ((submission_mode = ANY (ARRAY['self'::text, 'partner_on_behalf'::text, 'client_via_partner_link'::text])));
ALTER TABLE public.assessment_entitlements ADD CONSTRAINT uq_assessment_entitlement UNIQUE (assessment_id, assessment_type);
ALTER TABLE public.assessments ADD CONSTRAINT assessments_assessment_type_check CHECK (((assessment_type)::text = ANY (ARRAY['statutory_health'::text, 'labour_code'::text, 'dpdp'::text, 'document'::text, 'ctc_calculator'::text, 'gratuity_calculator'::text, 'state_wise_compliance'::text, 'food_business'::text])));
ALTER TABLE public.assessments ADD CONSTRAINT assessments_pkey PRIMARY KEY (id);
ALTER TABLE public.assessments ADD CONSTRAINT assessments_submission_mode_check CHECK ((submission_mode = ANY (ARRAY['self'::text, 'partner_on_behalf'::text, 'client_via_partner_link'::text])));
ALTER TABLE public.auto_dealer_assessments ADD CONSTRAINT auto_dealer_assessments_compliance_status_check CHECK ((compliance_status = ANY (ARRAY['green'::text, 'yellow'::text, 'red'::text])));
ALTER TABLE public.auto_dealer_assessments ADD CONSTRAINT auto_dealer_assessments_labour_regime_check CHECK ((labour_regime = ANY (ARRAY['new'::text, 'legacy'::text])));
ALTER TABLE public.auto_dealer_assessments ADD CONSTRAINT auto_dealer_assessments_overall_score_check CHECK (((overall_score >= 0) AND (overall_score <= 100)));
ALTER TABLE public.auto_dealer_assessments ADD CONSTRAINT auto_dealer_assessments_payment_status_check CHECK ((payment_status = ANY (ARRAY['pending'::text, 'initiated'::text, 'paid'::text, 'failed'::text, 'refunded'::text])));
ALTER TABLE public.auto_dealer_assessments ADD CONSTRAINT auto_dealer_assessments_pkey PRIMARY KEY (id);
ALTER TABLE public.auto_dealer_assessments ADD CONSTRAINT auto_dealer_assessments_price_tier_check CHECK ((price_tier = ANY (ARRAY['basic'::text, 'standard'::text, 'premium'::text])));
ALTER TABLE public.auto_dealer_assessments ADD CONSTRAINT auto_dealer_assessments_submission_mode_check CHECK ((submission_mode = ANY (ARRAY['self'::text, 'partner_on_behalf'::text, 'client_via_partner_link'::text])));
ALTER TABLE public.companies ADD CONSTRAINT companies_gstin_check CHECK (((gstin IS NULL) OR (length(gstin) = 15)));
ALTER TABLE public.companies ADD CONSTRAINT companies_pan_check CHECK (((pan IS NULL) OR (length(pan) = 10)));
ALTER TABLE public.companies ADD CONSTRAINT companies_pkey PRIMARY KEY (id);
ALTER TABLE public.consent_logs ADD CONSTRAINT consent_logs_pkey PRIMARY KEY (id);
ALTER TABLE public.epf_interest_rates ADD CONSTRAINT epf_interest_rates_pkey PRIMARY KEY (fy);
ALTER TABLE public.epf_interest_rates ADD CONSTRAINT epf_interest_rates_status_check CHECK ((status = ANY (ARRAY['recommended'::text, 'notified'::text, 'credited'::text])));
ALTER TABLE public.events ADD CONSTRAINT events_pkey PRIMARY KEY (id);
ALTER TABLE public.expert_call_requests ADD CONSTRAINT expert_call_requests_pkey PRIMARY KEY (id);
ALTER TABLE public.feedback ADD CONSTRAINT feedback_nps_score_check CHECK (((nps_score >= 0) AND (nps_score <= 10)));
ALTER TABLE public.feedback ADD CONSTRAINT feedback_pkey PRIMARY KEY (id);
ALTER TABLE public.gst_rates_by_hsn ADD CONSTRAINT gst_rates_by_hsn_pkey PRIMARY KEY (id);
ALTER TABLE public.leads ADD CONSTRAINT leads_pkey PRIMARY KEY (id);
ALTER TABLE public.otp_attempts ADD CONSTRAINT otp_attempts_action_check CHECK ((action = ANY (ARRAY['request'::text, 'verify'::text])));
ALTER TABLE public.otp_attempts ADD CONSTRAINT otp_attempts_attempt_count_check CHECK ((attempt_count >= 0));
ALTER TABLE public.otp_attempts ADD CONSTRAINT otp_attempts_pkey PRIMARY KEY (id);
ALTER TABLE public.payments ADD CONSTRAINT payments_pkey PRIMARY KEY (id);
ALTER TABLE public.payments ADD CONSTRAINT payments_razorpay_order_id_key UNIQUE (razorpay_order_id);
ALTER TABLE public.payments ADD CONSTRAINT payments_razorpay_payment_id_key UNIQUE (razorpay_payment_id);
ALTER TABLE public.pf_calc_saved ADD CONSTRAINT pf_calc_saved_name_check CHECK (((char_length(name) >= 1) AND (char_length(name) <= 120)));
ALTER TABLE public.pf_calc_saved ADD CONSTRAINT pf_calc_saved_pkey PRIMARY KEY (id);
ALTER TABLE public.pf_calc_sessions ADD CONSTRAINT pf_calc_sessions_pkey PRIMARY KEY (id);
ALTER TABLE public.pf_calc_shares ADD CONSTRAINT pf_calc_shares_pkey PRIMARY KEY (slug);
ALTER TABLE public.pf_calc_shares ADD CONSTRAINT pf_calc_shares_slug_check CHECK ((slug ~ '^[A-Za-z0-9_-]{8,32}$'::text));
ALTER TABLE public.posh_assessments ADD CONSTRAINT posh_assessments_pkey PRIMARY KEY (id);
ALTER TABLE public.posh_assessments ADD CONSTRAINT posh_assessments_risk_level_check CHECK ((risk_level = ANY (ARRAY['low'::text, 'medium'::text, 'high'::text, 'critical'::text])));
ALTER TABLE public.posh_assessments ADD CONSTRAINT posh_assessments_submission_mode_check CHECK ((submission_mode = ANY (ARRAY['self'::text, 'partner_on_behalf'::text, 'client_via_partner_link'::text])));
ALTER TABLE public.profiles ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);
ALTER TABLE public.promo_codes ADD CONSTRAINT promo_codes_code_key UNIQUE (code);
ALTER TABLE public.promo_codes ADD CONSTRAINT promo_codes_kind_check CHECK ((kind = 'full_waiver'::text));
ALTER TABLE public.promo_codes ADD CONSTRAINT promo_codes_pkey PRIMARY KEY (id);
ALTER TABLE public.promo_redemptions ADD CONSTRAINT promo_redemptions_pkey PRIMARY KEY (id);
ALTER TABLE public.report_preparers ADD CONSTRAINT report_preparers_brand_color_check CHECK (((brand_color IS NULL) OR (brand_color ~ '^#[0-9A-Fa-f]{6}$'::text)));
ALTER TABLE public.report_preparers ADD CONSTRAINT report_preparers_designation_check CHECK ((designation = ANY (ARRAY['CA'::text, 'CS'::text, 'CMA'::text, 'Advocate'::text, 'Consultant'::text, 'Other'::text])));
ALTER TABLE public.report_preparers ADD CONSTRAINT report_preparers_email_key UNIQUE (email);
ALTER TABLE public.report_preparers ADD CONSTRAINT report_preparers_pkey PRIMARY KEY (id);
ALTER TABLE public.state_pt_slabs ADD CONSTRAINT state_pt_slabs_pkey PRIMARY KEY (id);
ALTER TABLE public.state_s_and_e ADD CONSTRAINT state_s_and_e_pkey PRIMARY KEY (id);
ALTER TABLE public.state_s_and_e ADD CONSTRAINT state_s_and_e_state_code_key UNIQUE (state_code);
ALTER TABLE public.statutory_params ADD CONSTRAINT statutory_params_key_effective_from_key UNIQUE (key, effective_from);
ALTER TABLE public.statutory_params ADD CONSTRAINT statutory_params_pkey PRIMARY KEY (id);
ALTER TABLE public.statutory_params ADD CONSTRAINT statutory_params_status_check CHECK ((status = ANY (ARRAY['in_force'::text, 'under_clarification'::text, 'alternative_reading'::text, 'assumption'::text, 'superseded'::text])));
ALTER TABLE public.suggestions ADD CONSTRAINT suggestions_category_check CHECK ((category = ANY (ARRAY['improve_existing'::text, 'new_assessment'::text, 'new_tool'::text, 'bug_report'::text, 'other'::text])));
ALTER TABLE public.suggestions ADD CONSTRAINT suggestions_pkey PRIMARY KEY (id);
ALTER TABLE public.users ADD CONSTRAINT users_email_key UNIQUE (email);
ALTER TABLE public.users ADD CONSTRAINT users_pkey PRIMARY KEY (id);

-- Foreign keys ---------------------------------------------------------------
ALTER TABLE public.assessment_entitlements ADD CONSTRAINT assessment_entitlements_preparer_id_fkey FOREIGN KEY (preparer_id) REFERENCES public.report_preparers(id) ON DELETE SET NULL;
ALTER TABLE public.assessments ADD CONSTRAINT assessments_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE SET NULL;
ALTER TABLE public.assessments ADD CONSTRAINT assessments_payment_id_fkey FOREIGN KEY (payment_id) REFERENCES public.payments(id) ON DELETE SET NULL;
ALTER TABLE public.assessments ADD CONSTRAINT assessments_preparer_id_fkey FOREIGN KEY (preparer_id) REFERENCES public.report_preparers(id) ON DELETE SET NULL;
ALTER TABLE public.assessments ADD CONSTRAINT assessments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE public.auto_dealer_assessments ADD CONSTRAINT auto_dealer_assessments_preparer_id_fkey FOREIGN KEY (preparer_id) REFERENCES public.report_preparers(id) ON DELETE SET NULL;
ALTER TABLE public.companies ADD CONSTRAINT companies_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE public.consent_logs ADD CONSTRAINT consent_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE public.events ADD CONSTRAINT events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.feedback ADD CONSTRAINT feedback_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.assessments(id) ON DELETE SET NULL;
ALTER TABLE public.feedback ADD CONSTRAINT feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE SET NULL;
ALTER TABLE public.leads ADD CONSTRAINT leads_source_session_id_fkey FOREIGN KEY (source_session_id) REFERENCES public.pf_calc_sessions(id) ON DELETE SET NULL;
ALTER TABLE public.otp_attempts ADD CONSTRAINT otp_attempts_assessment_id_fkey FOREIGN KEY (assessment_id) REFERENCES public.auto_dealer_assessments(id) ON DELETE SET NULL;
ALTER TABLE public.payments ADD CONSTRAINT payments_company_id_fkey FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE SET NULL;
ALTER TABLE public.payments ADD CONSTRAINT payments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;
ALTER TABLE public.pf_calc_saved ADD CONSTRAINT pf_calc_saved_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.pf_calc_sessions ADD CONSTRAINT pf_calc_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;
ALTER TABLE public.posh_assessments ADD CONSTRAINT posh_assessments_preparer_id_fkey FOREIGN KEY (preparer_id) REFERENCES public.report_preparers(id) ON DELETE SET NULL;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Indexes --------------------------------------------------------------------
CREATE INDEX idx_ae_assessment ON public.assessment_entitlements USING btree (assessment_id, assessment_type);
CREATE INDEX idx_ae_order ON public.assessment_entitlements USING btree (razorpay_order_id) WHERE (razorpay_order_id IS NOT NULL);
CREATE INDEX idx_ae_status ON public.assessment_entitlements USING btree (status);
CREATE INDEX idx_assessment_entitlements_preparer_id ON public.assessment_entitlements USING btree (preparer_id) WHERE (preparer_id IS NOT NULL);
CREATE INDEX idx_assessments_preparer_id ON public.assessments USING btree (preparer_id) WHERE (preparer_id IS NOT NULL);
CREATE INDEX idx_assessments_status ON public.assessments USING btree (status);
CREATE INDEX idx_assessments_type ON public.assessments USING btree (assessment_type);
CREATE INDEX idx_assessments_user_id ON public.assessments USING btree (user_id);
CREATE INDEX idx_assessments_user_type ON public.assessments USING btree (user_id, assessment_type) WHERE (user_id IS NOT NULL);
CREATE INDEX idx_ada_created_at ON public.auto_dealer_assessments USING btree (created_at DESC);
CREATE INDEX idx_ada_payment_status ON public.auto_dealer_assessments USING btree (payment_status);
CREATE INDEX idx_ada_user_email ON public.auto_dealer_assessments USING btree (user_email);
CREATE INDEX idx_auto_dealer_assessments_preparer_id ON public.auto_dealer_assessments USING btree (preparer_id) WHERE (preparer_id IS NOT NULL);
CREATE INDEX idx_companies_user_id ON public.companies USING btree (user_id);
CREATE INDEX idx_consent_logs_user_id ON public.consent_logs USING btree (user_id);
CREATE INDEX idx_events_name_created ON public.events USING btree (event_name, created_at DESC);
CREATE INDEX idx_events_properties ON public.events USING gin (properties);
CREATE INDEX idx_events_user_created ON public.events USING btree (user_id, created_at DESC);
CREATE INDEX idx_ecr_assessment ON public.expert_call_requests USING btree (assessment_id, assessment_type);
CREATE INDEX idx_ecr_created_at ON public.expert_call_requests USING btree (created_at);
CREATE INDEX idx_feedback_assessment_id ON public.feedback USING btree (assessment_id);
CREATE INDEX idx_feedback_assessment_type ON public.feedback USING btree (assessment_type);
CREATE INDEX idx_feedback_nps_score ON public.feedback USING btree (nps_score);
CREATE INDEX idx_feedback_user_id ON public.feedback USING btree (user_id);
CREATE INDEX idx_gst_category ON public.gst_rates_by_hsn USING btree (vehicle_category);
CREATE INDEX idx_gst_hsn_effective ON public.gst_rates_by_hsn USING btree (hsn, effective_from DESC);
CREATE INDEX idx_leads_email ON public.leads USING btree (email);
CREATE INDEX idx_leads_source_created ON public.leads USING btree (source, created_at);
CREATE INDEX idx_otp_email_created ON public.otp_attempts USING btree (email, created_at DESC);
CREATE INDEX idx_otp_expires ON public.otp_attempts USING btree (expires_at);
CREATE INDEX idx_payments_status ON public.payments USING btree (status);
CREATE INDEX idx_payments_user_id ON public.payments USING btree (user_id);
CREATE INDEX idx_pf_calc_saved_user_id ON public.pf_calc_saved USING btree (user_id);
CREATE INDEX idx_pf_calc_sessions_anon_created ON public.pf_calc_sessions USING btree (anon_id, created_at);
CREATE INDEX idx_pf_calc_sessions_expires_at ON public.pf_calc_sessions USING btree (expires_at);
CREATE INDEX idx_pf_calc_sessions_user_id ON public.pf_calc_sessions USING btree (user_id);
CREATE INDEX idx_pf_calc_shares_expires_at ON public.pf_calc_shares USING btree (expires_at);
CREATE INDEX idx_posh_assessments_created_at ON public.posh_assessments USING btree (created_at DESC);
CREATE INDEX idx_posh_assessments_email ON public.posh_assessments USING btree (email);
CREATE INDEX idx_posh_assessments_preparer_id ON public.posh_assessments USING btree (preparer_id) WHERE (preparer_id IS NOT NULL);
CREATE INDEX idx_profiles_email ON public.profiles USING btree (email) WHERE (email IS NOT NULL);
CREATE INDEX idx_profiles_first_source ON public.profiles USING btree (first_source);
CREATE INDEX idx_profiles_last_seen ON public.profiles USING btree (last_seen_at DESC);
CREATE INDEX idx_profiles_lifecycle ON public.profiles USING btree (lifecycle_stage);
CREATE INDEX idx_pc_code ON public.promo_codes USING btree (code) WHERE (active = true);
CREATE INDEX idx_pr_assessment ON public.promo_redemptions USING btree (assessment_id);
CREATE INDEX idx_pr_code ON public.promo_redemptions USING btree (promo_code);
CREATE INDEX idx_pt_state_effective ON public.state_pt_slabs USING btree (state_code, effective_from DESC);
CREATE INDEX idx_statutory_params_key ON public.statutory_params USING btree (key);
CREATE INDEX idx_suggestions_category ON public.suggestions USING btree (category);
CREATE INDEX idx_suggestions_created_at ON public.suggestions USING btree (created_at);

-- Functions ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_pf_share(p_slug text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    SELECT s.inputs
    FROM public.pf_calc_shares s
    WHERE s.slug = p_slug AND s.expires_at > NOW()
$function$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  INSERT INTO public.profiles (id, email, email_verified_at)
  VALUES (NEW.id, NEW.email, NEW.email_confirmed_at)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_user_email_verified()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF NEW.email_confirmed_at IS NOT NULL AND OLD.email_confirmed_at IS NULL THEN
    UPDATE public.profiles
    SET
      email             = NEW.email,
      email_verified_at = NEW.email_confirmed_at,
      lifecycle_stage   = CASE WHEN lifecycle_stage = 'anonymous' THEN 'verified' ELSE lifecycle_stage END,
      updated_at        = NOW()
    WHERE id = NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_auto_dealer_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$function$;

-- Triggers -------------------------------------------------------------------
CREATE TRIGGER trg_auto_dealer_updated_at BEFORE UPDATE ON public.auto_dealer_assessments FOR EACH ROW EXECUTE FUNCTION public.update_auto_dealer_updated_at();
CREATE TRIGGER companies_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();
CREATE TRIGGER profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
CREATE TRIGGER on_auth_user_email_verified AFTER UPDATE OF email_confirmed_at ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_user_email_verified();
CREATE TRIGGER users_updated_at BEFORE UPDATE ON public.users FOR EACH ROW EXECUTE FUNCTION public.update_updated_at();

-- Row level security ---------------------------------------------------------
ALTER TABLE public.assessment_entitlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auto_dealer_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.epf_interest_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expert_call_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gst_rates_by_hsn ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.otp_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pf_calc_saved ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pf_calc_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pf_calc_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posh_assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.report_preparers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.state_pt_slabs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.state_s_and_e ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.statutory_params ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suggestions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- Policies -------------------------------------------------------------------
CREATE POLICY "Users can view own assessments" ON public.assessments AS PERMISSIVE FOR ALL TO public USING ((auth.uid() = user_id));
CREATE POLICY ada_anon_insert ON public.auto_dealer_assessments AS PERMISSIVE FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY ada_owner_select ON public.auto_dealer_assessments AS PERMISSIVE FOR SELECT TO authenticated USING (((auth.email() = user_email) AND (email_verified = true)));
CREATE POLICY ada_owner_update ON public.auto_dealer_assessments AS PERMISSIVE FOR UPDATE TO authenticated USING (((auth.email() = user_email) AND (email_verified = true))) WITH CHECK ((auth.email() = user_email));
CREATE POLICY "Allow company inserts via service role" ON public.companies AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Users can view own companies" ON public.companies AS PERMISSIVE FOR ALL TO public USING ((auth.uid() = user_id));
CREATE POLICY "Users can insert consent logs" ON public.consent_logs AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users can view own consent logs" ON public.consent_logs AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() = user_id));
CREATE POLICY "Public read EPF interest rates" ON public.epf_interest_rates AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY users_insert_own_events ON public.events AS PERMISSIVE FOR INSERT TO public WITH CHECK ((auth.uid() = user_id));
CREATE POLICY users_read_own_events ON public.events AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() = user_id));
CREATE POLICY "Allow anonymous inserts" ON public.expert_call_requests AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow anonymous feedback inserts" ON public.feedback AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Service role full access" ON public.feedback AS PERMISSIVE FOR ALL TO public USING ((auth.role() = 'service_role'::text));
CREATE POLICY gst_rates_public_read ON public.gst_rates_by_hsn AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY otp_anon_insert ON public.otp_attempts AS PERMISSIVE FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Users can view own payments" ON public.payments AS PERMISSIVE FOR ALL TO public USING ((auth.uid() = user_id));
CREATE POLICY "Users delete own PF saves" ON public.pf_calc_saved AS PERMISSIVE FOR DELETE TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "Users insert own PF saves" ON public.pf_calc_saved AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "Users read own PF saves" ON public.pf_calc_saved AS PERMISSIVE FOR SELECT TO authenticated USING ((user_id = ( SELECT auth.uid() AS uid)));
CREATE POLICY "Anyone can insert posh assessments" ON public.posh_assessments AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);
CREATE POLICY users_read_own_profile ON public.profiles AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() = id));
CREATE POLICY users_update_own_profile ON public.profiles AS PERMISSIVE FOR UPDATE TO public USING ((auth.uid() = id)) WITH CHECK ((auth.uid() = id));
CREATE POLICY pt_slabs_public_read ON public.state_pt_slabs AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY s_and_e_public_read ON public.state_s_and_e AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Public read statutory params" ON public.statutory_params AS PERMISSIVE FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can insert suggestions" ON public.suggestions AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Allow user inserts via service role" ON public.users AS PERMISSIVE FOR INSERT TO public WITH CHECK (true);
CREATE POLICY "Users can update own profile" ON public.users AS PERMISSIVE FOR UPDATE TO public USING ((auth.uid() = id));
CREATE POLICY "Users can view own profile" ON public.users AS PERMISSIVE FOR SELECT TO public USING ((auth.uid() = id));
