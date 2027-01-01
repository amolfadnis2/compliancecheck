/**
 * One worked fix from each public sample report, shown before payment.
 *
 * Copied from `buildSampleReport()` because that module pulls in the PDF
 * generator. `tests/unit/sample-fixes.test.ts` fails if a copy differs from the
 * report, so change the compliance rule first, then this file.
 */

import { ASSESSMENT_TYPES, type AssessmentType } from '@/lib/constants/assessment-types'

export interface SampleFix {
  questionId: string
  title: string
  law: string
  penalty: string
  deadline: string
  /** The first two steps only; `totalSteps` says how many the report has. */
  steps: [string, string]
  totalSteps: number
}

export const SAMPLE_FIXES: Partial<Record<AssessmentType, SampleFix>> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: {
    questionId: 'pf_2',
    title: 'Monthly PF Contribution Deposit',
    law: 'Code on Social Security, 2020 - Section 16 | EPF Scheme, 2026 - Para 20 (due date) and Para 23 (damages)',
    penalty: 'Interest at 12% a year plus damages, for each month of delay, of 0.25% of the arrears (up to 2 months late), 0.5% (2 to 4 months) or 1% (over 4 months). Damages cannot exceed the arrears',
    deadline: '15th of following month',
    steps: [
      'Calculate arrears with 12% interest immediately',
      'For PF that fell due before 14 June 2024, check the VISHWAS 2026 scheme on the EPFO employer portal: it settles old damages at the current lower rates once interest is paid',
    ],
    totalSteps: 6,
  },
  [ASSESSMENT_TYPES.DPDP]: {
    questionId: 'breach_3',
    title: 'Affected Party Notification',
    law: 'DPDP Act 2023 - Section 8(6) | DPDP Rules 2025 - Rule 7(1)',
    penalty: 'Up to Rs. 200 Cr for failing to notify affected individuals',
    deadline: '13 May 2027',
    steps: [
      'Create notification templates covering: breach nature, data involved, consequences',
      'Include recommended protective actions for users',
    ],
    totalSteps: 5,
  },
  [ASSESSMENT_TYPES.POSH]: {
    questionId: 'POSH_ICC_006',
    title: 'Issue Written Nomination Orders for All ICC Members',
    law: 'POSH Act 2013, Section 4(1)',
    penalty: 'Informal appointments may not constitute valid ICC; Section 26 penalties if ICC deemed invalid',
    deadline: 'At time of ICC constitution',
    steps: [
      'Create formal nomination order template covering member name, designation, ICC role, effective date',
      'Issue individual nomination orders for each ICC member',
    ],
    totalSteps: 6,
  },
  [ASSESSMENT_TYPES.LABOUR_CODE]: {
    questionId: 'wages_1',
    title: 'Pay minimum wages as per Central/State notification',
    law: 'Code on Wages 2019, Section 5 and 6',
    penalty: 'Fine up to Rs.50,000 for paying less than is due (Code on Wages s.54(1)(a)); a repeat within 5 years: imprisonment up to 3 months and/or fine up to Rs.1 lakh',
    deadline: 'Every wage period - monthly wages are due by the 7th of the next month',
    steps: [
      'Download latest minimum wage notification from labour.gov.in',
      'Audit current wages against applicable Central/State rates',
    ],
    totalSteps: 8,
  },
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: {
    questionId: 'ESI_01',
    title: 'ESIC Registration',
    law: 'Code on Social Security, 2020 - Section 3 and First Schedule (10 or more employees) | Social Security (Central) Rules, 2026 - Rule 5',
    penalty: 'Back contributions with 12% interest a year and monthly damages. Not paying contributions is an offence under the Code on Social Security 2020 (s.133): imprisonment of 1 to 3 years and a Rs.1 lakh fine if the employee share was deducted but not paid, or 2 to 6 months and a Rs.50,000 fine in other cases',
    deadline: 'Within 15 days of applicability (10+ employees with wages up to Rs.21,000)',
    steps: [
      'Register online at esic.gov.in using Shram Suvidha Portal credentials',
      'Obtain 17-digit ESIC Code for your establishment',
    ],
    totalSteps: 6,
  },
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: {
    questionId: 'fssai_labelling_compliance',
    title: 'FSSAI-Compliant Labelling of Packaged Food',
    law: 'FSS (Labelling and Display) Regulations 2020; FSS Act 2006, Section 52',
    penalty: 'Misbranded food: penalty up to Rs.3 lakh (FSS Act Section 52)',
    deadline: 'Before selling any packaged item',
    steps: [
      'List every packaged item you sell (sauces, bakery, takeaway packs with labels)',
      'Add product name, ingredients, net quantity, FSSAI logo and licence number, date of manufacture and best-before',
    ],
    totalSteps: 4,
  },
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: {
    questionId: 'itc_1',
    title: 'Reconcile the purchase register with GSTR-2B every month before filing GSTR-3B',
    law: 'CGST Act 2017, Section 16(2)(aa); CGST Rules, Rule 36(4)',
    penalty: 'Excess ITC is recovered with 18% interest (Section 50(3)) and penalty under Section 73 / 74, or 74A (FY 2024-25 onwards)',
    deadline: 'Monthly, after GSTR-2B is generated (14th) and before the GSTR-3B due date',
    steps: [
      'Download GSTR-2B each month from the portal',
      'Match it invoice by invoice with your purchase register (GSTIN, invoice number, date, taxable value, tax)',
    ],
    totalSteps: 4,
  },
}
