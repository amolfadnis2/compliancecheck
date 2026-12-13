/**
 * ASSESSMENT TYPES - Single Source of Truth
 * 
 * IMPORTANT: Always import from this file. Never hardcode assessment type strings.
 * This prevents mismatches between API, frontend, and database.
 * 
 * Usage:
 *   import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'
 *   
 *   // In API routes:
 *   assessment_type: ASSESSMENT_TYPES.DPDP
 *   
 *   // In components:
 *   if (type === ASSESSMENT_TYPES.LABOUR_CODE) { ... }
 */

export const ASSESSMENT_TYPES = {
  STATUTORY_HEALTH: 'statutory_health',
  LABOUR_CODE: 'labour_code',
  DPDP: 'dpdp',
  STATE_WISE_COMPLIANCE: 'state_wise_compliance',
  FOOD_BUSINESS: 'food_business',
  POSH: 'posh',
  AUTO_DEALER: 'auto_dealer',
  GST_COMPLIANCE: 'gst_compliance',
} as const;

// Type for assessment type values
export type AssessmentType = typeof ASSESSMENT_TYPES[keyof typeof ASSESSMENT_TYPES];

export type PricingTier = 'free' | 'paid';

export const ASSESSMENT_PRICING: Record<AssessmentType, PricingTier> = {
  [ASSESSMENT_TYPES.DPDP]: 'paid',
  [ASSESSMENT_TYPES.LABOUR_CODE]: 'paid',
  [ASSESSMENT_TYPES.POSH]: 'paid',
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: 'paid',
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: 'paid',
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: 'paid',
  [ASSESSMENT_TYPES.AUTO_DEALER]: 'paid',
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: 'paid',
};

export function isPaidAssessment(type: AssessmentType): boolean {
  return ASSESSMENT_PRICING[type] === 'paid';
}

// Per-assessment price and live-payment rollout flag.
// Set live: true one assessment at a time after QA in Razorpay test mode.
export interface AssessmentPriceConfig {
  amountPaise: number;
  live: boolean;
}

export const ASSESSMENT_PRICES: Record<AssessmentType, AssessmentPriceConfig> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]:      { amountPaise: 49900,  live: true },
  [ASSESSMENT_TYPES.LABOUR_CODE]:           { amountPaise: 99900,  live: true },
  [ASSESSMENT_TYPES.DPDP]:                  { amountPaise: 249900, live: true },
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: { amountPaise: 49900,  live: true },
  [ASSESSMENT_TYPES.FOOD_BUSINESS]:         { amountPaise: 99900,  live: true },
  [ASSESSMENT_TYPES.POSH]:                  { amountPaise: 199900, live: true },
  [ASSESSMENT_TYPES.AUTO_DEALER]:           { amountPaise: 299900, live: true },
  [ASSESSMENT_TYPES.GST_COMPLIANCE]:        { amountPaise: 49900,  live: true },
};

/**
 * When each assessment's questions, rules, citations and action plans were
 * last reviewed against the law (ISO date). Shown as "Content last reviewed"
 * on the free summary and the paid PDF, and used as the landing page's
 * sitemap lastModified. Bump the date for every type you re-check.
 */
export const ASSESSMENT_LAST_REVIEWED: Record<AssessmentType, string> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]:      '2026-11-22',
  [ASSESSMENT_TYPES.LABOUR_CODE]:           '2026-11-22',
  [ASSESSMENT_TYPES.DPDP]:                  '2026-11-22',
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: '2026-11-22',
  [ASSESSMENT_TYPES.FOOD_BUSINESS]:         '2026-11-22',
  [ASSESSMENT_TYPES.POSH]:                  '2026-11-22',
  [ASSESSMENT_TYPES.AUTO_DEALER]:           '2026-12-11',
  [ASSESSMENT_TYPES.GST_COMPLIANCE]:        '2026-12-13',
};

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** "2026-11-22" -> "22 November 2026" (locale- and timezone-independent). */
export function formatReviewDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${MONTH_NAMES[m - 1]} ${y}`;
}

export function getLastReviewedLabel(type: AssessmentType): string {
  return formatReviewDate(ASSESSMENT_LAST_REVIEWED[type]);
}

export function getAssessmentPricePaise(type: AssessmentType): number {
  return ASSESSMENT_PRICES[type].amountPaise;
}

export function isPaymentLive(type: AssessmentType): boolean {
  return ASSESSMENT_PRICES[type]?.live ?? false;
}

/**
 * Helper to validate if a string is a valid assessment type
 */
export function isValidAssessmentType(type: string): type is AssessmentType {
  return Object.values(ASSESSMENT_TYPES).includes(type as AssessmentType);
}

/**
 * Get display name for assessment type
 */
export function getAssessmentDisplayName(type: AssessmentType): string {
  const displayNames: Record<AssessmentType, string> = {
    [ASSESSMENT_TYPES.STATUTORY_HEALTH]: 'Statutory Health Check',
    [ASSESSMENT_TYPES.LABOUR_CODE]: 'Labour Code Readiness',
    [ASSESSMENT_TYPES.DPDP]: 'DPDP Gap Assessment',
    [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: 'State-Wise Compliance Check',
    [ASSESSMENT_TYPES.FOOD_BUSINESS]: 'Restaurant & Food Business Compliance',
    [ASSESSMENT_TYPES.POSH]: 'POSH Act 2013 Compliance',
    [ASSESSMENT_TYPES.AUTO_DEALER]: 'Auto Dealer Compliance Assessment',
    [ASSESSMENT_TYPES.GST_COMPLIANCE]: 'GST Compliance Health Check',
  };
  return displayNames[type] || type;
}

/**
 * LocalStorage key generator - ensures consistent keys
 */
export function getLocalStorageKey(assessmentId: string): string {
  return `assessment_${assessmentId}`;
}

export function getComplianceStatus(score: number): 'compliant' | 'needs_attention' | 'non_compliant' {
  if (score >= 90) return 'compliant'
  if (score >= 70) return 'needs_attention'
  return 'non_compliant'
}

export function getStatusLabel(score: number): string {
  const s = getComplianceStatus(score)
  return s === 'compliant' ? 'Compliant' : s === 'needs_attention' ? 'Needs Attention' : 'Non-Compliant'
}

export const STATUS_COLOR = {
  compliant: '#16a34a',
  needs_attention: '#d97706',
  non_compliant: '#dc2626',
} as const
