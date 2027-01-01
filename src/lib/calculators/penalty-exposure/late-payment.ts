import { daysBetween } from '@/lib/calculators/gst/late-fee'

export type LatePaymentScheme = 'pf' | 'esic'

/** Simple yearly interest: Code on Social Security 2020, Section 127; S.O. 2698(E), 29 May 2026. */
export const LATE_INTEREST_RATE = 0.12

export const INTEREST_NOTIFICATION = 'https://www.labour.gov.in/static/uploads/2026/06/730db9e9a2b244dba77b741b37fd842d.pdf'
export const EPF_SCHEME_2026 = 'https://egazette.gov.in/WriteReadData/2026/273957.pdf'
export const ESI_REGULATIONS_2026 = 'https://egazette.gov.in/WriteReadData/2026/278125.pdf'

/**
 * Contributions due on or after these dates use the current damages rates:
 * PF from 14 June 2024 (EPF Scheme 2026, para 23(2)); ESIC from the ESI
 * (General) Regulations 2026. Older dues use the earlier yearly scale.
 */
export const CURRENT_DAMAGES_FROM: Record<LatePaymentScheme, string> = {
  pf: '2024-06-14',
  esic: '2026-11-21',
}

/** Damages band: applies when the delay is at least `fromMonths`. Highest first. */
interface Band { fromMonths: number; rate: number }

/** EPF Scheme 2026, para 23: share of the arrears per month of delay. */
export const PF_MONTHLY_DAMAGES: Band[] = [
  { fromMonths: 4, rate: 0.01 },
  { fromMonths: 2, rate: 0.005 },
  { fromMonths: 0, rate: 0.0025 },
]
/** ESI (General) Regulations 2026, reg. 22. */
export const ESIC_MONTHLY_DAMAGES: Band[] = [{ fromMonths: 0, rate: 0.01 }]
/** Earlier scale for both PF and ESIC: share of the arrears per year. */
export const OLD_YEARLY_DAMAGES: Band[] = [
  { fromMonths: 6, rate: 0.25 },
  { fromMonths: 4, rate: 0.15 },
  { fromMonths: 2, rate: 0.1 },
  { fromMonths: 0, rate: 0.05 },
]

export interface LatePaymentInput {
  scheme: LatePaymentScheme
  amount: number
  /** Month the wages were for, YYYY-MM. */
  wageMonth: string
  /** YYYY-MM-DD */
  paidOn: string
}

export interface LatePaymentResult {
  dueDate: string
  daysLate: number
  interest: number
  damages: number
  /** The rate used, in words. */
  damagesRate: string
  usesOldScale: boolean
  total: number
}

/** PF and ESIC are both due within 15 days of the end of the wage month. */
export function contributionDueDate(wageMonth: string): string {
  const [y, m] = wageMonth.split('-').map(Number)
  return m === 12 ? `${y + 1}-01-15` : `${y}-${String(m + 1).padStart(2, '0')}-15`
}

/** Complete calendar months between two ISO dates. */
function fullMonths(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number)
  const [y2, m2, d2] = toIso.split('-').map(Number)
  return (y2 - y1) * 12 + (m2 - m1) - (d2 < d1 ? 1 : 0)
}

const percent = (rate: number) => `${Math.round(rate * 10_000) / 100}%`

export function calculateLatePayment(input: LatePaymentInput): LatePaymentResult {
  const dueDate = contributionDueDate(input.wageMonth)
  const daysLate = daysBetween(dueDate, input.paidOn)
  const usesOldScale = dueDate < CURRENT_DAMAGES_FROM[input.scheme]
  const bands = usesOldScale
    ? OLD_YEARLY_DAMAGES
    : input.scheme === 'pf' ? PF_MONTHLY_DAMAGES : ESIC_MONTHLY_DAMAGES
  const months = fullMonths(dueDate, input.paidOn)
  const { rate } = bands.find((b) => months >= b.fromMonths) ?? bands[bands.length - 1]
  const yearlyRate = usesOldScale ? rate : rate * 12
  const years = daysLate / 365

  const interest = Math.round(input.amount * LATE_INTEREST_RATE * years)
  // Damages can never be more than the arrears (Section 128).
  const damages = Math.round(Math.min(input.amount * yearlyRate * years, input.amount))

  return {
    dueDate,
    daysLate,
    interest,
    damages,
    damagesRate: `${percent(rate)} a ${usesOldScale ? 'year' : 'month'}`,
    usesOldScale,
    total: interest + damages,
  }
}
