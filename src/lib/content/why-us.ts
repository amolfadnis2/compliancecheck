/**
 * "Why not just ask my CA or ChatGPT?" - single source for the block on the
 * homepage and the 8 assessment pages, the blog end card, llms.txt and the
 * assessment pages' Google descriptions.
 *
 * Every line must stay true of the product. Never say or imply that a CA, CS
 * or lawyer reviewed the content, and never name another firm.
 */

import {
  ASSESSMENT_PRICES,
  ASSESSMENT_TYPES,
  getAssessmentPricePaise,
  type AssessmentType,
} from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { getSampleReportPath } from '@/lib/pdf/sample-report-paths'

export const WHY_US_HEADING = 'Why not just ask my CA or ChatGPT?'
export const LAW_LINE = 'The full report names the law behind each legal gap, so you or your CA can check it.'

const HOME_CA_LINE =
  'Keep them. Many focus on tax and accounts, so take them your list of labour, POSH and data-protection gaps.'

const CA_LINES: Record<AssessmentType, string> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]:
    'Keep them. Many focus on tax and accounts, so use this to see whether PF, ESI, Professional Tax, gratuity and bonus are covered too.',
  [ASSESSMENT_TYPES.LABOUR_CODE]:
    'Keep them. Many focus on tax and accounts, so use this to see what the four Labour Codes ask of you as an employer.',
  [ASSESSMENT_TYPES.DPDP]:
    'Keep them. Data protection usually sits outside tax and accounts work, so use this to see what still needs an owner.',
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]:
    "Keep them. Use this to see which of your state's rules apply, then ask who is handling each one.",
  [ASSESSMENT_TYPES.FOOD_BUSINESS]:
    'Keep them. Food, fire and liquor licences usually sit outside tax and accounts work, so use this to see what is missing.',
  [ASSESSMENT_TYPES.POSH]:
    'Keep them. The Internal Committee, training and annual report usually sit outside tax and accounts work.',
  [ASSESSMENT_TYPES.AUTO_DEALER]:
    'Keep them. Trade certificates, workshop safety and insurance rules usually sit outside tax and accounts work.',
  [ASSESSMENT_TYPES.GST_COMPLIANCE]:
    'Keep them. They file your returns; this checks the day-to-day process behind those returns and gives you a fix list to take to them.',
}

/** The four items of the block. No `type` = the homepage version. */
export function whyUsItems(type?: AssessmentType): { title: string; body: string }[] {
  return [
    { title: 'Your CA', body: type ? CA_LINES[type] : HOME_CA_LINE },
    {
      title: 'ChatGPT',
      body: 'Good for questions you know to ask. This asks the ones you might miss, using the same checklist every time.',
    },
    { title: 'Check us', body: LAW_LINE },
    {
      title: "What it isn't",
      body: "A self-assessment, not legal advice. It doesn't file returns or represent you.",
    },
  ]
}

/** Links under the block. The sample is left out where none exists. */
export function whyUsLinks(type?: AssessmentType): { label: string; href: string; external: boolean }[] {
  const sample = type ? getSampleReportPath(type) : null
  return [
    ...(sample ? [{ label: 'See a sample report', href: sample, external: true }] : []),
    { label: 'Who built this', href: '/about', external: false },
  ]
}

export function lowestReportPriceINR(): number {
  return Math.min(...Object.values(ASSESSMENT_PRICES).map((p) => p.amountPaise)) / 100
}

const DESCRIPTION_INTROS: Record<AssessmentType, string> = {
  [ASSESSMENT_TYPES.STATUTORY_HEALTH]: 'Check PF, ESI, Professional Tax, gratuity and bonus in 12 yes/no questions.',
  [ASSESSMENT_TYPES.LABOUR_CODE]: 'Check your readiness for the 4 Labour Codes, in force since 21 Nov 2025.',
  [ASSESSMENT_TYPES.DPDP]: '38-question DPDP Act gap assessment: consent, rights, security and breaches.',
  [ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE]: 'See which state rules apply: Professional Tax, LWF, Shops & Establishments.',
  [ASSESSMENT_TYPES.FOOD_BUSINESS]: 'Check FSSAI, Fire NOC, liquor licence, GST and labour for your food business.',
  [ASSESSMENT_TYPES.POSH]: 'Check your POSH committee, policy, training, complaints and annual report.',
  [ASSESSMENT_TYPES.AUTO_DEALER]: 'For 2W and 4W dealers: trade certificate, GST, labour and workshop rules.',
  [ASSESSMENT_TYPES.GST_COMPLIANCE]: 'Check GST registration, e-invoice, ITC and IMS, reverse charge and returns.',
}

/** Google description of an assessment page (at most 155 characters). */
export function landingDescription(type: AssessmentType): string {
  const price = formatPrice(getAssessmentPricePaise(type) / 100)
  return `${DESCRIPTION_INTROS[type]} Free summary. Full report ${price} names the law behind each legal gap.`
}
