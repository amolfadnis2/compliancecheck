/** Offer comparison / CTC engine for Tax Year 2026-27. Pure: no React, no network. */
export * from './rules'
export * from './money'
export * from './tax'
export * from './payroll'
export * from './cities'
export * from './offer'
// zod-based parseRuleSet lives in './rules-schema' (server/tests only; keeps zod out of the client bundle).
