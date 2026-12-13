import { GST_RATES, type GstRate } from './constants'

export type AmountMode = 'exclusive' | 'inclusive'
export type SupplyPlace = 'intra' | 'inter'

export interface GstRateInput {
  amount: number
  rate: GstRate
  mode: AmountMode
  supply: SupplyPlace
}

export interface GstRateResult {
  taxableValue: number
  totalTax: number
  cgst: number
  sgst: number
  igst: number
  grossAmount: number
}

const round2 = (n: number) => Math.round(n * 100) / 100

export function isGstRate(n: number): n is GstRate {
  return (GST_RATES as readonly number[]).includes(n)
}

/** Split an amount into taxable value and GST (CGST+SGST intra-state, IGST inter-state). */
export function calculateGst({ amount, rate, mode, supply }: GstRateInput): GstRateResult {
  const safeAmount = Math.max(0, amount ?? 0)
  const taxableValue = mode === 'exclusive' ? safeAmount : safeAmount / (1 + rate / 100)
  const totalTax = round2(taxableValue * rate / 100)
  const taxable = round2(taxableValue)
  const half = round2(totalTax / 2)
  return {
    taxableValue: taxable,
    totalTax,
    cgst: supply === 'intra' ? half : 0,
    sgst: supply === 'intra' ? round2(totalTax - half) : 0,
    igst: supply === 'inter' ? totalTax : 0,
    grossAmount: round2(taxable + totalTax),
  }
}
