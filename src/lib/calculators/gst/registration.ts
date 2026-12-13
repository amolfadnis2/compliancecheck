import {
  ANNUAL_RETURN,
  COMPOSITION_75_LAKH_STATES,
  COMPOSITION_LIMITS,
  E_INVOICE,
  REGISTRATION_THRESHOLDS,
  TEN_LAKH_STATES,
  TWENTY_LAKH_GOODS_STATES,
} from './constants'

export type SupplyType = 'goods' | 'services' | 'mixed'

/** Sec 24 CGST Act: registration regardless of turnover. */
export const COMPULSORY_TRIGGERS = [
  { id: 'interstate_goods', label: 'I sell goods to buyers in other states' },
  { id: 'ecommerce_seller', label: 'I sell goods through an e-commerce marketplace (Amazon, Flipkart, etc.)' },
  { id: 'casual', label: 'I am a casual taxable person (exhibitions, temporary stalls in another state)' },
  { id: 'rcm', label: 'I must pay tax under reverse charge' },
  { id: 'ecommerce_operator', label: 'I run an e-commerce platform that collects TCS' },
  { id: 'isd', label: 'I am an Input Service Distributor' },
] as const
export type CompulsoryTrigger = typeof COMPULSORY_TRIGGERS[number]['id']

export interface RegistrationInput {
  state: string
  supplyType: SupplyType
  /** Aggregate turnover (all-India, same PAN) for the financial year, in rupees. */
  turnover: number
  triggers: CompulsoryTrigger[]
}

export interface RegistrationResult {
  threshold: number
  registrationRequired: boolean
  reason: 'turnover' | 'compulsory' | 'below_threshold'
  triggersHit: CompulsoryTrigger[]
  composition: { eligible: boolean; limit: number; reason: string }
  eInvoiceMandatory: boolean
  eInvoiceThirtyDayLimit: boolean
  gstr9Required: boolean
  gstr9cRequired: boolean
}

export function registrationThreshold(state: string, supplyType: SupplyType): number {
  if ((TEN_LAKH_STATES as readonly string[]).includes(state)) return REGISTRATION_THRESHOLDS.specialCategory
  if (supplyType !== 'goods') return REGISTRATION_THRESHOLDS.servicesStandard
  if ((TWENTY_LAKH_GOODS_STATES as readonly string[]).includes(state)) return REGISTRATION_THRESHOLDS.goodsReduced
  return REGISTRATION_THRESHOLDS.goodsStandard
}

function compositionCheck(input: RegistrationInput): RegistrationResult['composition'] {
  const turnover = input.turnover ?? 0
  if (input.supplyType === 'services') {
    const limit = COMPOSITION_LIMITS.services
    return turnover <= limit
      ? { eligible: true, limit, reason: `Eligible for the Sec 10(2A) services scheme at ${COMPOSITION_LIMITS.servicesRatePercent}%.` }
      : { eligible: false, limit, reason: 'Turnover is above the services composition limit.' }
  }
  const limit = (COMPOSITION_75_LAKH_STATES as readonly string[]).includes(input.state)
    ? COMPOSITION_LIMITS.goodsReduced
    : COMPOSITION_LIMITS.goodsStandard
  if (input.triggers.includes('interstate_goods')) {
    return { eligible: false, limit, reason: 'Composition dealers cannot make inter-state outward supplies of goods.' }
  }
  if (input.triggers.includes('ecommerce_seller')) {
    return { eligible: false, limit, reason: 'Composition dealers cannot supply goods through an e-commerce operator that collects TCS.' }
  }
  return turnover <= limit
    ? { eligible: true, limit, reason: 'Eligible for the Sec 10(1) composition scheme (no ITC; CMP-08 quarterly, GSTR-4 annually).' }
    : { eligible: false, limit, reason: 'Turnover is above the composition limit.' }
}

export function checkRegistration(input: RegistrationInput): RegistrationResult {
  const turnover = Math.max(0, input.turnover ?? 0)
  const threshold = registrationThreshold(input.state, input.supplyType)
  const triggersHit = [...input.triggers]
  const overThreshold = turnover > threshold
  return {
    threshold,
    registrationRequired: overThreshold || triggersHit.length > 0,
    reason: overThreshold ? 'turnover' : triggersHit.length > 0 ? 'compulsory' : 'below_threshold',
    triggersHit,
    composition: compositionCheck({ ...input, turnover }),
    eInvoiceMandatory: turnover > E_INVOICE.mandatoryAboveAato,
    eInvoiceThirtyDayLimit: turnover >= E_INVOICE.thirtyDayLimitFromAato,
    gstr9Required: turnover > ANNUAL_RETURN.gstr9ExemptUpTo,
    gstr9cRequired: turnover > ANNUAL_RETURN.gstr9cAbove,
  }
}
