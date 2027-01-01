import { GST_AMENDMENT_2026_START, GSTR3B_LATE_FEE_RELIEF, INTEREST_RATE_PERCENT, LATE_FEE, TIME_BAR_YEARS } from './constants'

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
  /** Last day this return can be filed (ISO). */
  lastFilingDate: string
  timeBarred: boolean
  /** True when the Sec 47(1) proviso (due dates from 1 April 2027) covers this GSTR-3B. Not deducted from lateFee. */
  lateFeeReliefApplies: boolean
}

const DAY_MS = 86_400_000

function parseDate(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number)
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1)
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.max(0, Math.round((parseDate(toIso) - parseDate(fromIso)) / DAY_MS))
}

const toIso = (ms: number) => new Date(ms).toISOString().slice(0, 10)

/**
 * Last day a return can be filed. Three years from its due date; from 1 April
 * 2027, GSTR-1 / 3B / 4 close on 30 November after the financial year instead.
 * Our reading: the amending Act has no saving clause, so a period whose
 * 30 November has already passed closes on 31 March 2027. Ignores the earlier
 * cut-off when the annual return has been filed (the page says so).
 */
export function lastFilingDate(dueDateIso: string, returnType: ReturnType): string {
  const [y, m, d] = dueDateIso.split('-').map(Number)
  const threeYears = toIso(Date.UTC(y + TIME_BAR_YEARS, m - 1, d))
  if (returnType === 'GSTR-9' || threeYears < GST_AMENDMENT_2026_START) return threeYears
  // March returns fall due in April (or are extended into it), so Jan-Apr due dates belong to the year just ending.
  const fyEndYear = returnType === 'GSTR-4' || m <= 4 ? y : y + 1
  const november30 = `${fyEndYear}-11-30`
  return november30 < GST_AMENDMENT_2026_START ? toIso(parseDate(GST_AMENDMENT_2026_START) - DAY_MS) : november30
}

/** True once the filing window has closed on `todayIso`. */
export function isTimeBarred(dueDateIso: string, todayIso: string, returnType: ReturnType = 'GSTR-3B'): boolean {
  return todayIso > lastFilingDate(dueDateIso, returnType)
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

/** Filed by the last day of the due date's month (the Sec 47(1) proviso's condition). */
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
  const lateFeeReliefApplies =
    input.returnType === 'GSTR-3B' &&
    input.dueDate >= GST_AMENDMENT_2026_START &&
    daysLate > 0 &&
    (input.priorYearTurnover ?? 0) <= GSTR3B_LATE_FEE_RELIEF.turnoverUpTo &&
    filedWithinDueMonth(input.dueDate, input.filingDate)
  return {
    daysLate,
    lateFee,
    lateFeeCgst,
    lateFeeSgst: lateFee - lateFeeCgst,
    cap,
    interest,
    total: lateFee + interest,
    lastFilingDate: lastFilingDate(input.dueDate, input.returnType),
    timeBarred: isTimeBarred(input.dueDate, todayIso, input.returnType),
    lateFeeReliefApplies,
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
