/**
 * Money helpers. Amounts are rupees held as numbers and kept to the paisa
 * (2 decimals) at every step; final figures are rounded where the law says
 * (tax to the nearest Rs 10, PF to the nearest Rs 1).
 */

/** Round to the paisa. */
export function paise(x: number): number {
  return Math.round((x + Number.EPSILON) * 100) / 100
}

/** Round to the nearest `step` rupees (half rounds up), e.g. step 10 for tax. */
export function roundTo(x: number, step: number): number {
  return Math.round(paise(x) / step) * step
}

/** Rs with Indian digit grouping: 1234567 → "₹12,34,567". */
export function formatInr(x: number): string {
  const sign = x < 0 ? '-' : ''
  return `${sign}₹${Math.round(Math.abs(x)).toLocaleString('en-IN')}`
}

/** Sum of a list of numbers, kept to the paisa. */
export function sum(xs: number[]): number {
  return paise(xs.reduce((a, b) => a + b, 0))
}
