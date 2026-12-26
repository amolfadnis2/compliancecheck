import { jsPDF } from 'jspdf'
import { INDUSTRY_OPTIONS, type BusinessInput, type PenaltyExposureResult, type PenaltyRule } from './types'
import { AMOUNT_NOT_CONFIRMED, PENALTIES_CHECKED_ON } from './rules'
import { cleanText } from '@/lib/pdf/unified-report-generator'
import { formatReviewDate } from '@/lib/constants/assessment-types'
import { formatPrice } from '@/lib/constants/india'
import { describeAssessment, getAssessmentMeta } from '@/lib/seo/assessment-meta'

type RGB = [number, number, number]

const W = 210
const ML = 14
const CW = W - ML * 2
const PAGE_BOTTOM = 275

const PRIMARY: RGB = [30, 64, 175]
const DANGER: RGB = [185, 28, 28]
const TEXT: RGB = [31, 41, 55]
const TEXT_LIGHT: RGB = [90, 98, 112]
const AMBER: RGB = [146, 64, 14]

/** Returns the report as a data URI. */
export function generatePenaltyPDF(input: BusinessInput, result: PenaltyExposureResult): string {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const checkedOn = formatReviewDate(PENALTIES_CHECKED_ON)
  let y = 0

  const ensure = (needed: number) => {
    if (y + needed > PAGE_BOTTOM) {
      doc.addPage()
      y = 20
    }
  }

  /** Wrapped text at the current position; moves y down. */
  const write = (
    text: string,
    { size = 9, color = TEXT, bold = false, gap = 2 }: { size?: number; color?: RGB; bold?: boolean; gap?: number } = {}
  ) => {
    doc.setFontSize(size)
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    const lines: string[] = doc.splitTextToSize(cleanText(text), CW)
    const lineHeight = size * 0.45
    ensure(lines.length * lineHeight)
    doc.setTextColor(...color)
    doc.text(lines, ML, y, { lineHeightFactor: 1.27 })
    y += lines.length * lineHeight + gap
  }

  const heading = (text: string) => {
    ensure(30)
    y += 4
    write(text, { size: 13, bold: true, gap: 3 })
  }

  const penalty = (rule: PenaltyRule) => {
    ensure(42)
    write(`${rule.law}: ${rule.violation}`, { size: 10, bold: true, gap: 1 })
    if (rule.onlyIf) write(`Applies only if ${rule.onlyIf}.`, { color: AMBER, gap: 1 })
    if (rule.fine) write(`Fine: ${rule.fine}`, { color: DANGER, gap: 1 })
    else write(AMOUNT_NOT_CONFIRMED, { gap: 1 })
    if (rule.jail) write(`Jail: ${rule.jail}`, { color: DANGER, gap: 1 })
    write(`What to do: ${rule.fix}`, { gap: 1 })
    write(`Law: ${rule.governmentRef}`, { size: 8, color: TEXT_LIGHT, gap: 1 })
    write(rule.officialLink, { size: 8, color: PRIMARY, gap: 5 })
  }

  // Header
  doc.setFillColor(...PRIMARY)
  doc.rect(0, 0, W, 44, 'F')
  doc.setTextColor(255, 255, 255)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.text('ComplianceCheck', ML, 17)
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(13)
  doc.text('Penalties that can apply to your business', ML, 26)
  doc.setFontSize(9)
  doc.text(`Checked against the law on ${checkedOn}`, ML, 35)

  // Profile and headline
  y = 54
  const industry = INDUSTRY_OPTIONS.find((o) => o.value === input.industry)?.label ?? input.industry
  write(
    `Based on: ${input.state} | ${input.employeeCount} employees | ${industry} | handles customer personal data: ${input.processesPersonalData ? 'yes' : 'no'}`,
    { color: TEXT_LIGHT, gap: 4 }
  )
  if (result.highest?.maxFine != null) {
    write(`Highest confirmed fine: ${formatPrice(result.highest.maxFine)}`, { size: 16, color: DANGER, bold: true, gap: 1 })
    write(`${result.highest.law}: ${result.highest.violation}. First offence, among the amounts we have confirmed.`, { gap: 4 })
  }
  write(
    'This is what the law allows, not a prediction. The authority decides the actual fine after looking at your case. If you already comply, these penalties do not apply to you. This is general information, not legal advice.',
    { size: 8.5, color: AMBER, gap: 2 }
  )

  heading(`Penalties that can apply today (${result.current.length})`)
  result.current.forEach(penalty)

  if (result.upcoming.length > 0) {
    heading(`Starting ${formatReviewDate(result.upcoming[0].startsOn!)} (${result.upcoming.length})`)
    write('These duties have not started yet. The fines below cannot be charged for them today.', { gap: 4 })
    result.upcoming.forEach(penalty)
  }

  heading('Check where you stand')
  for (const type of [result.mainAssessment, ...result.otherAssessments]) {
    const a = describeAssessment(getAssessmentMeta(type))
    ensure(18)
    write(a.name, { size: 10, bold: true, gap: 1 })
    write(a.isFree ? 'Free' : `Free score and top gaps. Full report ${formatPrice(a.pricePaise / 100)}, one-time.`, { gap: 1 })
    write(`https://compliancecheck.co.in${a.assessmentPath}`, { size: 8, color: PRIMARY, gap: 4 })
  }

  const pages = doc.getNumberOfPages()
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p)
    doc.setTextColor(...TEXT_LIGHT)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    doc.text('compliancecheck.co.in | General information, not legal advice.', ML, 289)
    doc.text(`Page ${p} of ${pages}`, W - ML, 289, { align: 'right' })
  }

  return doc.output('datauristring')
}
