/**
 * PostHog Event Schema for ComplianceCheck
 * Type-safe event definitions for all analytics tracking
 */

import type { ContactStepExit } from './contact-step-exit';
import { ASSESSMENT_TYPES, type AssessmentType as BaseAssessmentType } from '@/lib/constants/assessment-types';
import type { EntrySource } from './entry-source';

// =============================================================================
// ASSESSMENT TYPES - Re-export from single source of truth
// =============================================================================

// Use the canonical types from constants file — auto_dealer now in ASSESSMENT_TYPES
// code_on_wages / social_security / osh_code / industrial_relations removed:
// these are internal Labour Code sub-categories, not live assessment types
export type AssessmentType = BaseAssessmentType;

// Re-export for convenience
export { ASSESSMENT_TYPES };

export type UserTier = 'free' | 'pro' | 'enterprise';

export type OrganizationSize = 
  | '1-10' 
  | '11-20' 
  | '21-50' 
  | '51-100' 
  | '101-250' 
  | '251-500' 
  | '500+';

export type IndustryType = 
  | 'technology'
  | 'manufacturing'
  | 'healthcare'
  | 'retail'
  | 'finance'
  | 'education'
  | 'hospitality'
  | 'construction'
  | 'logistics'
  | 'other';

// =============================================================================
// EVENT PROPERTY INTERFACES
// =============================================================================

export interface AssessmentStartedProps {
  assessment_type: AssessmentType;
  /** Added automatically by trackAssessmentStarted (see entry-source.ts). */
  assessment_slug?: string;
  entry_source?: EntrySource;
  referrer_path?: string;
  post_slug?: string;
  organization_industry?: string;
  organization_size?: OrganizationSize;
  user_tier: UserTier;
  question_count: number;
  filtered_question_count?: number;
}

export interface AssessmentLandingViewProps {
  assessment_type: AssessmentType;
  assessment_slug: string;
  entry_source: EntrySource;
  referrer_path?: string;
  post_slug?: string;
}

export interface BlogCtaClickedProps {
  post_slug: string;
  assessment_slug: string;
  assessment_type: AssessmentType;
  variant: 'top' | 'inline' | 'end';
  /** 'post_specific' when the CTA used the post's own hook copy (see BLOG_CTA_MAP), else 'generic'. */
  copy?: 'generic' | 'post_specific';
}

/** A link on one assessment's landing page that offers a shorter assessment instead. */
export interface AssessmentCrossLinkClickedProps {
  from_type: AssessmentType;
  to_type: AssessmentType;
  placement: 'landing_hero';
}

export interface AssessmentProgressProps {
  assessment_type: AssessmentType;
  completion_percentage: number;
  questions_answered: number;
  current_category?: string;
  time_spent_seconds: number;
}

export interface AssessmentAbandonedProps {
  assessment_type: AssessmentType;
  completion_percentage: number;
  last_question_id?: string;
  last_category?: string;
  time_spent_seconds: number;
  questions_answered: number;
}


export interface AssessmentCompletedProps {
  assessment_type: AssessmentType;
  compliance_score: number;
  gap_count: number;
  high_priority_gaps: number;
  medium_priority_gaps?: number;
  low_priority_gaps?: number;
  time_to_complete_seconds: number;
  questions_answered: number;
  questions_skipped: number;
  organization_industry?: string;
  organization_size?: OrganizationSize;
}

export interface ReportViewedProps {
  assessment_type: AssessmentType;
  compliance_score: number;
  assessment_id?: string;
}

export interface ReportDownloadedProps {
  assessment_type: AssessmentType;
  format: 'pdf';
  compliance_score: number;
  assessment_id?: string;
  user_tier: UserTier;
}

export interface ReportEmailedProps {
  assessment_type: AssessmentType;
  compliance_score: number;
  assessment_id?: string;
  user_tier: UserTier;
}

export interface ReportSharedProps {
  assessment_type: AssessmentType;
  channel: 'whatsapp';
  assessment_id?: string;
  /** Whether a number was known, so WhatsApp opened straight to that chat. */
  has_phone: boolean;
}

export interface DocumentGeneratedProps {
  document_type: 'policy' | 'letter' | 'certificate' | 'consent_form';
  template_id: string;
  from_assessment: boolean;
  assessment_type?: AssessmentType;
}


// =============================================================================
// CONVERSION EVENTS
// =============================================================================

export interface FeatureGateHitProps {
  feature: 'pdf_export' | 'assessment_limit' | 'user_limit' | 'templates' | 'api_access';
  current_tier: UserTier;
  attempted_action: string;
  assessment_type?: AssessmentType;
}

export interface PricingPageViewedProps {
  source: 'feature_gate' | 'navbar' | 'dashboard_banner' | 'assessment_complete' | 'direct';
  current_tier: UserTier;
  assessment_type?: AssessmentType;
}

// One-time assessment report purchase (the per-assessment paywall).
export interface PaymentFunnelProps {
  assessment_type: AssessmentType;
  assessment_id: string;
  amount_inr: number;
  /** Partner mode (server-side revenue events; browser events get these as super properties). */
  submission_mode?: 'self' | 'partner_on_behalf' | 'client_via_partner_link';
  preparer_id?: string;
  preparer_designation?: string;
}

export type PaywallViewedProps = PaymentFunnelProps;

/** A click in the offer near the top of the pre-payment summary. */
export interface ReportOfferClickedProps {
  assessment_type: AssessmentType;
  amount_inr: number;
  target: 'checkout' | 'sample_report';
}

export type CheckoutStartedProps = PaymentFunnelProps;

export type CheckoutAbandonedProps = PaymentFunnelProps;

export interface PaymentSucceededProps extends PaymentFunnelProps {
  payment_method: 'razorpay' | 'waiver';
  /** Waivers only: the normal price of the report given away (amount_inr is 0). */
  list_price_inr?: number;
  /** 'client' = browser after verify; 'server' = verify/webhook backstop. */
  source?: 'client' | 'server' | 'webhook';
}

export interface PaymentFailedProps extends PaymentFunnelProps {
  stage: 'create_order' | 'checkout' | 'verify';
  error?: string;
}

export interface PromoRedeemedProps extends PaymentFunnelProps {
  succeeded: boolean;
  error?: string;
}

export interface NewsletterSignupRequestedProps {
  /** Where the opt-in was given: home page form, checkout checkbox, or email-gate checkbox. */
  source: 'home' | 'checkout' | 'email_gate' | 'contact_step' | 'penalty_calculator';
  succeeded: boolean;
}

export interface PaidReportViewedProps {
  assessment_type: AssessmentType;
  assessment_id: string;
  entitlement: 'paid' | 'waived';
}

export interface SubscriptionUpgradedProps {
  from_tier: UserTier;
  to_tier: UserTier;
  billing_cycle: 'monthly' | 'annual';
  revenue_inr: number;
  payment_method?: string;
}

export interface SubscriptionCancelledProps {
  tier: UserTier;
  tenure_days: number;
  reason?: string;
  feedback?: string;
}


// =============================================================================
// USER LIFECYCLE EVENTS
// =============================================================================

export interface UserSignedUpProps {
  method: 'email' | 'google' | 'magic_link';
  referral_source?: string;
  utm_source?: string;
  utm_medium?: string;
  utm_campaign?: string;
}

export interface UserLoggedInProps {
  method: 'email' | 'google' | 'magic_link';
}

export interface OrganizationCreatedProps {
  industry: string;
  employee_count: OrganizationSize;
  state: string;
  has_gstin: boolean;
}

export interface UserInvitedProps {
  inviter_role: 'admin' | 'editor';
  organization_size: number;
}

// =============================================================================
// FEEDBACK EVENTS
// =============================================================================

export interface FeedbackSubmittedProps {
  assessment_type: AssessmentType;
  nps_score: number;
  would_recommend: boolean;
  found_valuable?: boolean;
  ui_rating?: 'excellent' | 'good' | 'average' | 'poor';
  report_quality?: 'excellent' | 'good' | 'average' | 'poor';
  desired_features?: string[];
  has_comments: boolean;
}

export interface SuggestionSubmittedProps {
  category: 'improve_existing' | 'new_assessment' | 'new_tool' | 'bug_report' | 'other';
  has_contact: boolean;
}


// =============================================================================
// PARTNER MODE EVENTS (CA / CS / lawyer / consultant white-label reports)
// Only the firm is ever sent — never the client's company name or contacts.
// =============================================================================

export type PartnerSubmissionMode = 'self' | 'partner_on_behalf' | 'client_via_partner_link';

export interface ContactStepProps {
  assessment_type: AssessmentType;
  is_partner: boolean;
  questions_answered: number;
}

// Abandoned also says how far the visitor got with the form: a count of the
// four fields with something typed (never the values) and the required box.
export interface ContactStepAbandonedProps extends ContactStepProps {
  fields_filled: number;
  consent_ticked: boolean;
  exit: ContactStepExit;
}

// "See my results" was pressed but the form did not pass. Field names only,
// never the values.
export interface ContactStepBlockedProps extends ContactStepProps {
  invalid_fields: string[];
}

export interface PartnerModeToggledProps {
  on: boolean;
  assessment_type: AssessmentType;
}

export interface PartnerDetailsPrefilledProps {
  assessment_type: AssessmentType;
}

export interface PartnerLogoUploadedProps {
  size_kb: number;
  file_type: string;
}

export interface PartnerDetailsSubmittedProps {
  assessment_type: AssessmentType;
  designation: string;
  has_logo: boolean;
  has_brand_color: boolean;
  has_website: boolean;
}

// =============================================================================
// EVENT NAMES (for consistent naming across codebase)
// =============================================================================

export const ANALYTICS_EVENTS = {
  // Assessment lifecycle
  ASSESSMENT_LANDING_VIEW: 'assessment_landing_view',
  ASSESSMENT_STARTED: 'assessment_started',
  BLOG_CTA_CLICKED: 'blog_cta_clicked',
  ASSESSMENT_CROSS_LINK_CLICKED: 'assessment_cross_link_clicked',
  ASSESSMENT_PROGRESS: 'assessment_progress',
  ASSESSMENT_ABANDONED: 'assessment_abandoned',
  ASSESSMENT_COMPLETED: 'assessment_completed',
  
  // Reports & documents
  REPORT_VIEWED: 'report_viewed',
  REPORT_DOWNLOADED: 'report_downloaded',
  REPORT_EMAILED: 'report_emailed',
  REPORT_SHARED: 'report_shared',
  DOCUMENT_GENERATED: 'document_generated',
  
  // Conversion funnel
  FEATURE_GATE_HIT: 'feature_gate_hit',
  PRICING_PAGE_VIEWED: 'pricing_page_viewed',
  CHECKOUT_STARTED: 'checkout_started',
  PAYWALL_VIEWED: 'paywall_viewed',
  REPORT_OFFER_CLICKED: 'report_offer_clicked',
  CHECKOUT_ABANDONED: 'checkout_abandoned',
  PAYMENT_SUCCEEDED: 'payment_succeeded',
  PAYMENT_FAILED: 'payment_failed',
  PROMO_REDEEMED: 'promo_redeemed',
  PAID_REPORT_VIEWED: 'paid_report_viewed',
  SUBSCRIPTION_UPGRADED: 'subscription_upgraded',
  SUBSCRIPTION_CANCELLED: 'subscription_cancelled',
  
  // User lifecycle
  USER_SIGNED_UP: 'user_signed_up',
  USER_LOGGED_IN: 'user_logged_in',
  ORGANIZATION_CREATED: 'organization_created',
  USER_INVITED: 'user_invited',
  
  // Feedback
  FEEDBACK_SUBMITTED: 'feedback_submitted',
  SUGGESTION_SUBMITTED: 'suggestion_submitted',

  // Calculators
  CALCULATOR_COMPLETED: 'calculator_completed',

  // Partner mode
  PARTNER_MODE_TOGGLED: 'partner_mode_toggled',
  PARTNER_DETAILS_PREFILLED: 'partner_details_prefilled',
  PARTNER_LOGO_UPLOADED: 'partner_logo_uploaded',
  PARTNER_DETAILS_SUBMITTED: 'partner_details_submitted',

  // Contact step (end of the 8 paid assessments)
  CONTACT_STEP_VIEWED: 'contact_step_viewed',
  CONTACT_STEP_SUBMITTED: 'contact_step_submitted',
  CONTACT_STEP_ABANDONED: 'contact_step_abandoned',
  CONTACT_STEP_BLOCKED: 'contact_step_blocked',

  // Compliance Penalty calculator
  PENALTY_CALCULATOR_VIEWED: 'penalty_calculator_viewed',
  PENALTY_CALCULATOR_COMPLETED: 'penalty_calculator_completed',
  PENALTY_PDF_REQUESTED: 'penalty_pdf_requested',
  PENALTY_ASSESSMENT_CTA_CLICKED: 'penalty_assessment_cta_clicked',

  // Newsletter
  NEWSLETTER_SIGNUP_REQUESTED: 'newsletter_signup_requested',
} as const;

export type AnalyticsEventName = typeof ANALYTICS_EVENTS[keyof typeof ANALYTICS_EVENTS];
