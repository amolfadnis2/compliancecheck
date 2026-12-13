import { INTEREST_RATE_PERCENT, LATE_FEE, PROPOSED_3B_WAIVER, TIME_BAR_YEARS } from './constants'

export const RETURN_TYPES = [
  { id: 'GSTR-3B', label: 'GSTR-3B (monthly / quarterly summary return)' },
  { id: 'GSTR-1', label: 'GSTR-1 (outward supplies)' },
  { id: 'GSTR-4', label: 'GSTR-4 (composition annual return)' },
  { id: 'GSTR-9', label: 'GSTR-9 (annual return)' },
] as const
export type ReturnType = typeof RETURN_TYPES[number]['id']

export interface LateReturnInput {
  returnType: ReturnType
  /** ISO dates (YYYY-MM-DD). */
  dueDate: string
  filingDate: string
  nilReturn: boolean
  /** Previous-year aggregate turnover (rupees) — sets the late-fee cap. */
  priorYearTurnover: number
  /** Net cash tax paid late with this return (rupees). Interest applies only to this. */
  cashTaxPaidLate: number
  /** GSTR-9 only: turnover in the state / UT (rupees). Defaults to priorYearTurnover. */
  stateTurnover?: number
}

export interface LateReturnResult {
  daysLate: number
  lateFee: number
  lateFeeCgst: number
  lateFeeSgst: number
  cap: number
  interest: number
  total: number
  timeBarred: boolean
  /** True when the proposed (not notified) 57th Council GSTR-3B waiver would cover this return. */
  proposedWaiverWouldApply: boolean
}

const DAY_MS = 86_400_000

function parseDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1)
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.max(0, Math.round((parseDate(toIso) - parseDate(fromIso)) / DAY_MS))
}

/** True once the 3-year window from the due date has passed on `todayIso`. */
export function isTimeBarred(dueDateIso: string, todayIso: string): boolean {
  const [y, m, d] = dueDateIso.split('-').map(Number)
  return parseDate(todayIso) > Date.UTC(y + TIME_BAR_YEARS, m - 1, d)
}

function lateFeeCap(input: LateReturnInput): { perDay: number; cap: number } {
  const turnover = input.priorYearTurnover ?? 0
  if (input.returnType === 'GSTR-9') {
    const band = LATE_FEE.gstr9.find((b) => turnover <= b.upTo) ?? LATE_FEE.gstr9[LATE_FEE.gstr9.length - 1]
    const stateTurnover = input.stateTurnover ?? turnover
    return { perDay: band.perDay, cap: Math.round(stateTurnover * band.capPercentOfTurnover / 100) }
  }
  if (input.nilReturn) return { perDay: LATE_FEE.perDayNil, cap: LATE_FEE.nilCap }
  if (input.returnType === 'GSTR-4') return { perDay: LATE_FEE.perDay, cap: LATE_FEE.gstr4Cap }
  const band = LATE_FEE.monthlyCaps.find((b) => turnover <= b.upTo) ?? LATE_FEE.monthlyCaps[LATE_FEE.monthlyCaps.length - 1]
  return { perDay: LATE_FEE.perDay, cap: band.cap }
}

/** Filed by the last day of the due date's month (the proposed waiver's condition). */
function filedWithinDueMonth(dueIso: string, filingIso: string): boolean {
  const [y, m] = dueIso.split('-').map(Number)
  return parseDate(filingIso) < Date.UTC(y, m, 1)
}

export function calculateLateReturn(input: LateReturnInput, todayIso: string): LateReturnResult {
  const daysLate = daysBetween(input.dueDate, input.filingDate)
  const { perDay, cap } = lateFeeCap(input)
  const lateFee = Math.min(daysLate * perDay, cap)
  const lateFeeCgst = Math.round(lateFee / 2)
  const tax = Math.max(0, input.cashTaxPaidLate ?? 0)
  const interest = input.nilReturn ? 0 : Math.round(tax * INTEREST_RATE_PERCENT / 100 * daysLate / 365)
  const proposedWaiverWouldApply =
    input.returnType === 'GSTR-3B' &&
    daysLate > 0 &&
    (input.priorYearTurnover ?? 0) <= PROPOSED_3B_WAIVER.turnoverUpTo &&
    filedWithinDueMonth(input.dueDate, input.filingDate)
  return {
    daysLate,
    lateFee,
    lateFeeCgst,
    lateFeeSgst: lateFee - lateFeeCgst,
    cap,
    interest,
    total: lateFee + interest,
    timeBarred: isTimeBarred(input.dueDate, todayIso),
    proposedWaiverWouldApply,
  }
}

export interface ExposureSummary {
  returns: LateReturnResult[]
  totalLateFee: number
  totalInterest: number
  total: number
  timeBarredCount: number
}

export function summariseExposure(inputs: LateReturnInput[], todayIso: string): ExposureSummary {
  const returns = inputs.map((i) => calculateLateReturn(i, todayIso))
  const totalLateFee = returns.reduce((s, r) => s + r.lateFee, 0)
  const totalInterest = returns.reduce((s, r) => s + r.interest, 0)
  return {
    returns,
    totalLateFee,
    totalInterest,
    total: totalLateFee + totalInterest,
    timeBarredCount: returns.filter((r) => r.timeBarred).length,
  }
}
