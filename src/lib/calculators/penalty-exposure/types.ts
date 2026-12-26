import type { AssessmentType } from '@/lib/constants/assessment-types'

export type IndustryType =
  | 'it'
  | 'manufacturing'
  | 'food'
  | 'retail'
  | 'healthcare'
  | 'edtech'
  | 'financial'
  | 'other'

export type TurnoverBand =
  | 'lt40L'
  | '40L-2cr'
  | '2-10cr'
  | '10-50cr'
  | '50-500cr'
  | '500cr+'

export interface BusinessInput {
  state: string
  employeeCount: number
  industry: IndustryType
  annualTurnoverCr: number
  processesPersonalData: boolean
}

export interface PenaltyRule {
  id: string
  law: string
  violation: string
  appliesIf: (input: BusinessInput) => boolean
  /** Section that sets the penalty, and the official text it was checked against. */
  governmentRef: string
  officialLink: string
  /** Highest fixed fine for one violation, in rupees. null = no fixed ceiling (runs per day). */
  maxFine: number | null
  /** The fine in words, as the law sets it. null = not yet read in an official copy of the law. */
  fine: string | null
  /** Only when the law allows imprisonment. */
  jail?: string
  /** Set when the calculator cannot tell whether the law covers this business. */
  onlyIf?: string
  /** Set when the duty has not started yet (ISO date). */
  startsOn?: string
  fix: string
  assessment: AssessmentType | null
}

export interface PenaltyExposureResult {
  /** Penalties that can apply today, highest fixed fine first. */
  current: PenaltyRule[]
  /** Penalties for duties that have not started yet. */
  upcoming: PenaltyRule[]
  /** Highest confirmed fixed fine that can apply today, leaving out "only if" penalties. */
  highest: PenaltyRule | null
  /** Best-matching assessment: the main button. */
  mainAssessment: AssessmentType
  /** Other assessments that cover a listed penalty. */
  otherAssessments: AssessmentType[]
}

export const TURNOVER_BAND_LABELS: Record<TurnoverBand, string> = {
  'lt40L': 'Less than ₹40L',
  '40L-2cr': '₹40L – 2 Cr',
  '2-10cr': '₹2 – 10 Cr',
  '10-50cr': '₹10 – 50 Cr',
  '50-500cr': '₹50 – 500 Cr',
  '500cr+': '₹500 Cr+',
}

export const TURNOVER_BAND_TO_CR: Record<TurnoverBand, number> = {
  'lt40L': 0.2,
  '40L-2cr': 1.0,
  '2-10cr': 5.0,
  '10-50cr': 25.0,
  '50-500cr': 150.0,
  '500cr+': 750.0,
}

export const EMPLOYEE_SNAP_POINTS = [1, 5, 10, 20, 50, 100, 250, 500] as const

export const INDUSTRY_OPTIONS: Array<{ value: IndustryType; label: string }> = [
  { value: 'it', label: 'IT / ITeS' },
  { value: 'manufacturing', label: 'Manufacturing' },
  { value: 'food', label: 'Food / FBO' },
  { value: 'retail', label: 'Retail' },
  { value: 'healthcare', label: 'Healthcare' },
  { value: 'edtech', label: 'EdTech' },
  { value: 'financial', label: 'Financial Services' },
  { value: 'other', label: 'Other' },
]
