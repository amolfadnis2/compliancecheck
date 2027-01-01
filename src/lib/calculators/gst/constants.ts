/**
 * GST calculator constants — single source for every rate, threshold and cap
 * the free GST calculators (and their guide content) use. Do not hand-type
 * these figures anywhere else.
 */

/** When these rules were last checked against CBIC notifications (ISO date). */
export const GST_RULES_LAST_REVIEWED = '2026-12-13'

/** GST 2.0 rate slabs (Notifications 9/2025 & 10/2025-CT(Rate), from 22 Sept 2025). */
export const GST_RATES = [0, 0.25, 3, 5, 18, 40] as const
export type GstRate = typeof GST_RATES[number]

export const GST_RATE_LABELS: Record<GstRate, string> = {
  0: '0% (exempt / nil-rated)',
  0.25: '0.25% (rough diamonds, precious stones)',
  3: '3% (gold, silver, jewellery)',
  5: '5% (merit rate)',
  18: '18% (standard rate)',
  40: '40% (sin / luxury goods)',
}

const LAKH = 100_000
const CRORE = 10_000_000

/**
 * Registration thresholds — Sec 22 CGST Act + Notification 10/2019-CT.
 * - ₹10 lakh (goods and services): Manipur, Mizoram, Nagaland, Tripura.
 * - ₹20 lakh for goods (did not opt for ₹40 lakh): Arunachal Pradesh, Meghalaya,
 *   Puducherry, Sikkim, Telangana, Uttarakhand.
 */
export const TEN_LAKH_STATES = ['Manipur', 'Mizoram', 'Nagaland', 'Tripura'] as const
export const TWENTY_LAKH_GOODS_STATES = [
  'Arunachal Pradesh', 'Meghalaya', 'Puducherry', 'Sikkim', 'Telangana', 'Uttarakhand',
] as const

export const REGISTRATION_THRESHOLDS = {
  goodsStandard: 40 * LAKH,
  goodsReduced: 20 * LAKH,
  servicesStandard: 20 * LAKH,
  specialCategory: 10 * LAKH,
} as const

/**
 * Composition (Sec 10 + Notification 14/2019-CT): ₹1.5 crore, ₹75 lakh in the
 * states below; services under Sec 10(2A) at 6%: ₹50 lakh.
 */
export const COMPOSITION_75_LAKH_STATES = [
  'Arunachal Pradesh', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Sikkim', 'Tripura', 'Uttarakhand',
] as const

export const COMPOSITION_LIMITS = {
  goodsStandard: 150 * LAKH,
  goodsReduced: 75 * LAKH,
  services: 50 * LAKH,
  servicesRatePercent: 6,
} as const

/** E-invoicing (Notification 10/2023-CT) and the IRP 30-day reporting limit. */
export const E_INVOICE = {
  mandatoryAboveAato: 5 * CRORE,
  thirtyDayLimitFromAato: 10 * CRORE,
} as const

/** Annual return: GSTR-9 optional up to ₹2 crore (Notification 15/2025-CT); GSTR-9C above ₹5 crore. */
export const ANNUAL_RETURN = {
  gstr9ExemptUpTo: 2 * CRORE,
  gstr9cAbove: 5 * CRORE,
} as const

/** Interest under Sec 50(1) on net cash liability paid late (% per annum, simple). */
export const INTEREST_RATE_PERCENT = 18

/** Sec 39(11) / 37(5) / 44(2): a return cannot be filed after 3 years from its due date. */
export const TIME_BAR_YEARS = 3

/**
 * General start date of the CGST (Amendment) Act, 2026 (No. 26 of 2026, assent
 * 31 Dec 2026): https://egazette.gov.in/WriteReadData/2026/279233.pdf
 * From this date returns under Sec 37 and 39 (GSTR-1, GSTR-3B, GSTR-4) close on
 * 30 November after the financial year (or on filing the annual return, if
 * earlier). GSTR-9 (Sec 44, not amended) keeps the 3-year limit.
 */
export const GST_AMENDMENT_2026_START = '2027-04-01'

/**
 * Late fee per day (CGST + SGST combined) and caps.
 * GSTR-3B / GSTR-1: Notifications 19/2021 & 20/2021-CT.
 * GSTR-4: Notification 21/2021-CT. GSTR-9: Notification 07/2023-CT.
 */
export const LATE_FEE = {
  perDay: 50,
  perDayNil: 20,
  nilCap: 500,
  monthlyCaps: [
    { upTo: 150 * LAKH, cap: 2_000 },
    { upTo: 5 * CRORE, cap: 5_000 },
    { upTo: Infinity, cap: 10_000 },
  ],
  gstr4Cap: 2_000,
  gstr9: [
    { upTo: 5 * CRORE, perDay: 50, capPercentOfTurnover: 0.04 },
    { upTo: 20 * CRORE, perDay: 100, capPercentOfTurnover: 0.04 },
    { upTo: Infinity, perDay: 200, capPercentOfTurnover: 0.5 },
  ],
} as const

/**
 * Sec 47(1) proviso, from GST_AMENDMENT_2026_START: no late fee on a GSTR-3B
 * filed by the last day of its due month when preceding-year turnover was up to
 * ₹5 crore. Covers the CGST half; the SGST half needs each State's amendment.
 */
export const GSTR3B_LATE_FEE_RELIEF = {
  turnoverUpTo: 5 * CRORE,
} as const

export { LAKH, CRORE }
