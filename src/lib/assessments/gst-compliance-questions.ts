/**
 * GST Compliance Health Check — questions, applicability and scoring.
 *
 * A process check, not a filing tool: it asks how the business handles GST
 * (registration, invoicing, ITC, RCM, returns, annual return, notices) and
 * never asks for portal credentials or GSTIN data.
 *
 * Every question is yes/no with "yes" the compliant answer. Which questions
 * apply depends on the Step 0 screening (GstProfile). The rule for each
 * question (citation, remediation, portal link) is in gst-compliance-rules.ts
 * under the same id.
 */

import { GST_COMPLIANCE_RULES } from './gst-compliance-rules'

export const GST_TURNOVER_BANDS = [
  { value: 'upto_40l', label: 'Up to ₹40 lakh', maxCrore: 0.4 },
  { value: '40l_1_5cr', label: '₹40 lakh – ₹1.5 crore', maxCrore: 1.5 },
  { value: '1_5cr_2cr', label: '₹1.5 crore – ₹2 crore', maxCrore: 2 },
  { value: '2cr_5cr', label: '₹2 crore – ₹5 crore', maxCrore: 5 },
  { value: '5cr_10cr', label: '₹5 crore – ₹10 crore', maxCrore: 10 },
  { value: '10cr_20cr', label: '₹10 crore – ₹20 crore', maxCrore: 20 },
  { value: 'above_20cr', label: 'Above ₹20 crore', maxCrore: Infinity },
] as const
export type GstTurnoverBand = typeof GST_TURNOVER_BANDS[number]['value']

/** Step 0 screening answers. */
export interface GstProfile {
  registered: boolean
  turnoverBand: GstTurnoverBand
  composition: boolean
  ecommerce: boolean
  interstateGoods: boolean
}

/** Screening questions shown on Step 0 (all yes/no except the turnover band). */
export const GST_SCREENING_QUESTIONS = [
  { key: 'registered', text: 'Is the business registered under GST (has a GSTIN)?' },
  { key: 'composition', text: 'Are you in the composition scheme (CMP-08 / GSTR-4 filer)?' },
  { key: 'ecommerce', text: 'Do you sell through e-commerce marketplaces (Amazon, Flipkart, Swiggy, etc.)?' },
  { key: 'interstateGoods', text: 'Do you move or sell goods across state borders?' },
] as const

/** Turnover above `crore` (bands are exclusive at their lower edge). */
function turnoverAbove(band: GstTurnoverBand, crore: number): boolean {
  const idx = GST_TURNOVER_BANDS.findIndex((b) => b.value === band)
  const lowerEdge = idx > 0 ? GST_TURNOVER_BANDS[idx - 1].maxCrore : 0
  return lowerEdge >= crore
}

export interface GstCategory {
  id: string
  name: string
  description: string
}

export const GST_CATEGORIES: GstCategory[] = [
  { id: 'reg', name: 'Registration & Scheme', description: 'Thresholds, compulsory registration, places of business, composition' },
  { id: 'inv', name: 'Invoicing, E-invoice & E-way Bill', description: 'Invoice particulars, HSN rates, IRN, e-way bills, credit notes' },
  { id: 'itc', name: 'Input Tax Credit & IMS', description: 'GSTR-2B reconciliation, IMS actions, Rule 88D, reversals' },
  { id: 'rcm', name: 'Reverse Charge', description: 'RCM purchases and self-invoicing' },
  { id: 'ret', name: 'Return Filing Discipline', description: 'GSTR-1 / 3B timeliness, interest, GSTR-1A corrections, time-bar' },
  { id: 'ann', name: 'Annual Return', description: 'GSTR-9 and GSTR-9C' },
  { id: 'rec', name: 'Records & Notices', description: 'Record retention, portal notices, DRC-01B / 01C replies' },
]

export interface GstQuestion {
  id: string
  category: string
  text: string
  type: 'yes_no'
  helpText: string
  /** 3 = notice / demand risk, 2 = standard. */
  weight: number
  applies: (p: GstProfile) => boolean
}

const registered = (p: GstProfile) => p.registered
const regular = (p: GstProfile) => p.registered && !p.composition
const composition = (p: GstProfile) => p.registered && p.composition

const QUESTION_DEFS: Omit<GstQuestion, 'type'>[] = [
  // Registration & scheme
  { id: 'reg_1', category: 'reg', weight: 2, applies: () => true,
    text: 'Do you track your aggregate turnover (all branches on the same PAN, including exempt supplies) against your state\'s registration threshold every month?',
    helpText: 'Registration is required within 30 days of crossing ₹40 lakh (goods) / ₹20 lakh (services) — lower in some north-eastern and hill states.' },
  { id: 'reg_2', category: 'reg', weight: 3, applies: () => true,
    text: 'Have you checked whether a compulsory-registration trigger applies to you (inter-state goods supply, e-commerce sales, reverse charge, casual taxable person)?',
    helpText: 'Section 24 requires registration in these cases whatever your turnover.' },
  { id: 'reg_3', category: 'reg', weight: 2, applies: registered,
    text: 'Do you hold a separate GSTIN in every state or UT where you have a place of business (including warehouses and branch offices)?',
    helpText: 'Registration is state-wise: each state where you supply from needs its own GSTIN.' },
  { id: 'reg_4', category: 'reg', weight: 2, applies: registered,
    text: 'Are your registration details on the GST portal up to date (additional places of business, authorised signatory, bank account, contact details)?',
    helpText: 'Amend core fields through REG-14 within 15 days of the change.' },
  { id: 'reg_5', category: 'reg', weight: 3, applies: composition,
    text: 'Do you re-check composition eligibility every year (turnover limit, no inter-state outward supplies, no supplies through TCS-collecting e-commerce operators)?',
    helpText: 'Crossing a condition ends eligibility from that day; continuing to pay at composition rates creates a demand.' },

  // Invoicing, e-invoice & e-way bill
  { id: 'inv_1', category: 'inv', weight: 2, applies: registered,
    text: 'Do all your invoices (or bills of supply) carry the mandatory particulars — GSTIN, consecutive serial number, HSN/SAC, place of supply and tax breakup?',
    helpText: 'Rule 46 (tax invoice) / Rule 49 (bill of supply) list the required fields.' },
  { id: 'inv_2', category: 'inv', weight: 3, applies: regular,
    text: 'Were your HSN/SAC codes and tax rates re-checked after GST 2.0 (22 Sept 2025) and after each later rate notification?',
    helpText: 'GST 2.0 moved most items to 5% / 18% / 40%. A wrong rate means short payment with interest, or excess tax your customers cannot claim.' },
  { id: 'inv_3', category: 'inv', weight: 3, applies: (p) => regular(p) && turnoverAbove(p.turnoverBand, 5),
    text: 'Do you generate an IRN (e-invoice) on the IRP for every B2B invoice, credit note and debit note?',
    helpText: 'Mandatory when aggregate turnover in any year since 2017-18 exceeded ₹5 crore. A B2B invoice without an IRN is not a valid invoice, and your buyer loses ITC.' },
  { id: 'inv_4', category: 'inv', weight: 2, applies: (p) => regular(p) && turnoverAbove(p.turnoverBand, 10),
    text: 'Are all invoices reported to the IRP within 30 days of the invoice date?',
    helpText: 'From 1 April 2025 the IRP rejects documents older than 30 days for taxpayers with AATO of ₹10 crore or more.' },
  { id: 'inv_5', category: 'inv', weight: 2, applies: (p) => p.registered && p.interstateGoods,
    text: 'Do you generate an e-way bill before moving any consignment worth more than ₹50,000 (or your state\'s intra-state limit)?',
    helpText: 'Goods moved without a required e-way bill can be detained with a penalty under Section 129.' },
  { id: 'inv_6', category: 'inv', weight: 2, applies: regular,
    text: 'Do you issue credit and debit notes for price changes and returns, and report them in GSTR-1 within the Section 34 time limit (30 November after the financial year)?',
    helpText: 'A credit note reported late cannot reduce your output tax.' },

  // ITC & IMS
  { id: 'itc_1', category: 'itc', weight: 3, applies: regular,
    text: 'Do you reconcile your purchase register with GSTR-2B every month before filing GSTR-3B?',
    helpText: 'Rule 36(4): ITC is available only for invoices that appear in GSTR-2B.' },
  { id: 'itc_2', category: 'itc', weight: 2, applies: regular,
    text: 'Do you act on supplier invoices in the Invoice Management System (IMS) — accept, reject or keep pending — before GSTR-2B is generated?',
    helpText: 'Invoices with no action are deemed accepted and flow into GSTR-2B. IMS decides what credit you get, so wrong invoices must be rejected in time.' },
  { id: 'itc_3', category: 'itc', weight: 3, applies: regular,
    text: 'Is the ITC you claim in GSTR-3B always within the GSTR-2B figure, so you never trigger a DRC-01C intimation?',
    helpText: 'Rule 88D: an excess above ₹1 lakh or 20% (whichever is lower) triggers DRC-01C and, if unexplained, blocks GSTR-1 filing.' },
  { id: 'itc_4', category: 'itc', weight: 2, applies: regular,
    text: 'Do you reverse ITC when a supplier is not paid within 180 days of the invoice date?',
    helpText: 'Rule 37: reverse the credit with interest and re-claim it when you pay.' },
  { id: 'itc_5', category: 'itc', weight: 2, applies: regular,
    text: 'Do you reverse blocked credits (Section 17(5)) and the common-credit share for exempt supplies (Rules 42 and 43)?',
    helpText: 'Food, motor vehicles, club fees and personal-use items are blocked; credit used for exempt supplies must be reversed.' },
  { id: 'itc_6', category: 'itc', weight: 2, applies: regular,
    text: 'Do you check a supplier\'s GSTIN status and return-filing record before onboarding and before releasing large payments?',
    helpText: 'Credit from a cancelled or non-filing supplier is denied to you, and the tax may already be paid to that supplier.' },

  // Reverse charge
  { id: 'rcm_1', category: 'rcm', weight: 3, applies: registered,
    text: 'Have you listed every reverse-charge purchase (e.g. advocate fees, GTA, director sitting fees, sponsorship, renting from unregistered persons, import of services) and pay that tax in cash every month?',
    helpText: 'Section 9(3) / 9(4) and Section 5(3) IGST. RCM tax cannot be paid from ITC.' },
  { id: 'rcm_2', category: 'rcm', weight: 2, applies: registered,
    text: 'Do you raise a self-invoice for reverse-charge purchases from unregistered suppliers, and a payment voucher when you pay?',
    helpText: 'Section 31(3)(f) and (g). Without the self-invoice the ITC on RCM tax is at risk.' },

  // Return filing
  { id: 'ret_1', category: 'ret', weight: 3, applies: regular,
    text: 'Were GSTR-1 and GSTR-3B filed by the due date for every period in the last 12 months?',
    helpText: 'Late filing attracts a late fee per return, and GSTR-1 is blocked if GSTR-3B is pending.' },
  { id: 'ret_2', category: 'ret', weight: 3, applies: regular,
    text: 'When tax is paid late, do you work out and pay 18% interest under Section 50 on the cash portion?',
    helpText: 'Interest is uncapped and is often the largest part of a demand. The portal computes some of it, but not all.' },
  { id: 'ret_3', category: 'ret', weight: 3, applies: regular,
    text: 'Do you reconcile GSTR-1 with GSTR-3B every month and fix errors through GSTR-1A before filing GSTR-3B?',
    helpText: 'GSTR-3B outward liability is auto-filled from GSTR-1 and locked. Rule 88C sends DRC-01B when 3B liability is below GSTR-1.' },
  { id: 'ret_4', category: 'ret', weight: 3, applies: registered,
    text: 'Are all returns for past periods filed, with no GSTR-1, GSTR-3B or GSTR-4 pending for any period up to March 2026?',
    helpText: 'Today a return can be filed up to three years after its due date. From 1 April 2027 the limit for GSTR-1, GSTR-3B and GSTR-4 becomes 30 November after the financial year, or the annual return if earlier. On our reading, any still pending up to March 2026 can then no longer be filed.' },
  { id: 'ret_5', category: 'ret', weight: 2, applies: (p) => regular(p) && p.ecommerce,
    text: 'Do you reconcile TCS collected by e-commerce operators (shown in your GSTR-2X / electronic cash ledger) with your own sales every month?',
    helpText: 'Section 52: operators report your sales in GSTR-8. Mismatches with your GSTR-1 trigger notices.' },
  { id: 'ret_6', category: 'ret', weight: 3, applies: composition,
    text: 'Were CMP-08 (quarterly) and GSTR-4 (annual, due 30 June) filed on time for the last year?',
    helpText: 'GSTR-4 late fee is capped at ₹2,000 per return (₹500 nil). Late CMP-08 also attracts interest.' },

  // Annual return
  { id: 'ann_1', category: 'ann', weight: 3, applies: (p) => regular(p) && turnoverAbove(p.turnoverBand, 2),
    text: 'Is GSTR-9 filed by 31 December for each financial year?',
    helpText: 'GSTR-9 is optional up to ₹2 crore aggregate turnover and mandatory above it.' },
  { id: 'ann_2', category: 'ann', weight: 2, applies: (p) => regular(p) && turnoverAbove(p.turnoverBand, 5),
    text: 'Is GSTR-9C (self-certified reconciliation statement) filed along with GSTR-9?',
    helpText: 'Required above ₹5 crore aggregate turnover (Rule 80(3)).' },
  { id: 'ann_3', category: 'ann', weight: 2, applies: (p) => regular(p) && turnoverAbove(p.turnoverBand, 2),
    text: 'Before the annual return, do you reconcile your books with GSTR-1, GSTR-3B and GSTR-2B, and pay any shortfall through DRC-03?',
    helpText: 'Paying a shortfall voluntarily before a notice avoids penalties under Section 73(5).' },

  // Records & notices
  { id: 'rec_1', category: 'rec', weight: 2, applies: registered,
    text: 'Do you keep invoices, e-way bills, ITC workings and books for at least 72 months from the annual-return due date?',
    helpText: 'Section 35 / 36 and Rule 56. Records must be kept at the principal place of business or electronically.' },
  { id: 'rec_2', category: 'rec', weight: 3, applies: registered,
    text: 'Does someone check the GST portal\'s Notices / Additional Notices tab at least once a week?',
    helpText: 'Notices are served on the portal, and the reply period runs from the date they are uploaded — not when you see them.' },
  { id: 'rec_3', category: 'rec', weight: 3, applies: registered,
    text: 'Have all DRC-01B / DRC-01C intimations and ASMT-10 scrutiny notices been answered within the time allowed?',
    helpText: 'An unanswered intimation can block GSTR-1 filing and leads to a demand order.' },
  { id: 'rec_4', category: 'rec', weight: 2, applies: () => true,
    text: 'Is one named person (in-house or your CA) responsible for GST, working from a monthly compliance calendar?',
    helpText: 'Most GST gaps come from missed due dates and unclear ownership between the accountant and the business.' },
]

export const GST_QUESTIONS: GstQuestion[] = QUESTION_DEFS.map((q) => ({ ...q, type: 'yes_no' }))

export function getApplicableGstQuestions(profile: GstProfile): GstQuestion[] {
  return GST_QUESTIONS.filter((q) => q.applies(profile))
}

/** Parse the profile fields stored on userDetails ("yes"/"no" strings). */
export function gstProfileFrom(details: Record<string, unknown> | undefined): GstProfile {
  const yes = (k: string) => details?.[k] === 'yes'
  const band = details?.gstTurnoverBand
  const validBand = GST_TURNOVER_BANDS.some((b) => b.value === band) ? (band as GstTurnoverBand) : 'upto_40l'
  return {
    registered: yes('gstRegistered'),
    turnoverBand: validBand,
    composition: yes('gstComposition'),
    ecommerce: yes('gstEcommerce'),
    interstateGoods: yes('gstInterstateGoods'),
  }
}

export interface GstScore {
  overallScore: number
  categoryScores: Record<string, number>
  questionsAnswered: number
  totalQuestions: number
}

/** Weighted yes-share per category and overall, over the applicable questions only. */
export function calculateGstScore(responses: Record<string, string>, profile: GstProfile): GstScore {
  const applicable = getApplicableGstQuestions(profile)
  const earned: Record<string, number> = {}
  const max: Record<string, number> = {}
  let questionsAnswered = 0

  for (const q of applicable) {
    max[q.category] = (max[q.category] ?? 0) + q.weight
    earned[q.category] = earned[q.category] ?? 0
    const answer = responses[q.id]
    if (!answer) continue
    questionsAnswered++
    if (answer === 'yes') earned[q.category] += q.weight
  }

  const categoryScores: Record<string, number> = {}
  let totalEarned = 0
  let totalMax = 0
  for (const cat of GST_CATEGORIES) {
    const m = max[cat.id] ?? 0
    if (m === 0) continue
    const e = earned[cat.id] ?? 0
    categoryScores[cat.id] = Math.round((e / m) * 100)
    totalEarned += e
    totalMax += m
  }

  return {
    overallScore: totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0,
    categoryScores,
    questionsAnswered,
    totalQuestions: applicable.length,
  }
}

export interface GstActionItem {
  priority: 'high' | 'medium' | 'low'
  text: string
  category: string
}

/** One action item per "no" answer; weight-3 questions are high priority. */
export function generateGstActionItems(responses: Record<string, string>, profile: GstProfile): GstActionItem[] {
  const items: GstActionItem[] = getApplicableGstQuestions(profile)
    .filter((q) => responses[q.id] === 'no')
    .map((q) => ({
      priority: q.weight >= 3 ? 'high' : 'medium',
      text: GST_COMPLIANCE_RULES[q.id]?.requirement ?? q.text,
      category: q.category,
    }))
  const rank = { high: 0, medium: 1, low: 2 }
  return items.sort((a, b) => rank[a.priority] - rank[b.priority])
}
