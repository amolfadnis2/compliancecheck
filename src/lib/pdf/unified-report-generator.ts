import { jsPDF } from 'jspdf';
import { cleanText } from './pdf-primitives';
import {
  hexToRgb,
  preparerContactLine,
  preparerLine,
  PARTNER_DISCLAIMER,
  type ReportPreparer,
} from '@/lib/partner/types';
import { drawPartnerCoverHeader, drawPreparedByBox, partnerFooterText } from './partner-branding';

export type { ReportPreparer };

// ============================================================================
// CONSTANTS
// ============================================================================

const PAGE_WIDTH = 210;
const PAGE_HEIGHT = 297;
const MARGIN_LEFT = 15;
const MARGIN_RIGHT = 15;
const MARGIN_TOP = 15;
const MARGIN_BOTTOM = 20;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN_LEFT - MARGIN_RIGHT;

const COLORS = {
  primary: [30, 64, 175] as [number, number, number],
  success: [34, 197, 94] as [number, number, number],
  warning: [245, 158, 11] as [number, number, number],
  danger: [220, 38, 38] as [number, number, number],
  text: [31, 41, 55] as [number, number, number],
  textLight: [107, 114, 128] as [number, number, number],
  lightGray: [243, 244, 246] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

const FONTS = {
  title: 24,
  heading: 16,
  subheading: 14,
  body: 11,
  small: 9,
  tiny: 8,
};

// ============================================================================
// INTERFACES
// ============================================================================

export interface UnifiedUserDetails {
  fullName: string;
  email: string;
  phone?: string;
  companyName: string;
  state: string;
  employeeCount?: string;
  industry?: string;
}

export interface UnifiedCategoryScore {
  category: string;
  /** Stable category key as stored in the assessment row (peer benchmarks match on it). */
  key?: string;
  score: number;
  status: 'compliant' | 'needs_attention' | 'non_compliant';
  questionCount: number;
  compliantCount: number;
  /** Average score of peer assessments in this category (see lib/benchmarks). */
  peerAverage?: number;
}

export interface UnifiedActionItem {
  priority: 'high' | 'medium' | 'low';
  category: string;
  questionId: string;
  title: string;
  description: string;
  remediation: string[];
  governmentRef?: string;
  officialLink?: string;
  penalty?: string;
  deadline?: string;
}

export interface UnifiedCompliantItem {
  questionId: string;
  category: string;
  text: string;
}

export interface ReportConfig {
  assessmentTitle: string;
  assessmentSubtitle: string;
  legislationDescription: string;
  legislationLine2?: string;
  resources: { name: string; url: string }[];
  legislation: string[];
  deadlines: { item: string; date: string }[];
  deadlineWarning?: { text: string };
  filenamePrefix: string;
  /** "Content last reviewed" date (display text), from ASSESSMENT_LAST_REVIEWED. */
  lastReviewed?: string;
}

export interface UnifiedReportData {
  assessmentId: string;
  overallScore: number;
  riskLevel: string;
  penaltyExposure: string;
  categoryScores: UnifiedCategoryScore[];
  actionItems: UnifiedActionItem[];
  compliantItems: UnifiedCompliantItem[];
  userDetails: UnifiedUserDetails;
  config: ReportConfig;
  /**
   * Marks the PDF as a public sample built from a fictional company and
   * illustrative answers (see sample-report-fixtures.ts). Adds a banner to the
   * cover so a sample can never be mistaken for a real company's report.
   * Never set this for a real assessment.
   */
  isSample?: boolean;
  /**
   * Partner mode: the CA / CS / lawyer / consultant who prepared this report
   * for their client. When set, the cover, footer, closing box and disclaimer
   * carry their branding (a small "Powered by ComplianceCheck" credit stays).
   * When absent the report renders exactly as before.
   */
  preparedBy?: ReportPreparer;
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

// cleanText lives in pdf-primitives.ts so it is shared with the auto-dealer
// generator. Re-exported here to preserve the long-standing import path
// (see CLAUDE.md sec 5).
export { cleanText };

function getScoreColor(score: number): [number, number, number] {
  if (score >= 90) return COLORS.success;
  if (score >= 70) return COLORS.warning;
  return COLORS.danger;
}

function getPriorityColor(priority: string): [number, number, number] {
  switch (priority) {
    case 'high':
      return COLORS.danger;
    case 'medium':
      return COLORS.warning;
    case 'low':
      return COLORS.success;
    default:
      return COLORS.textLight;
  }
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

function checkPageBreak(doc: jsPDF, currentY: number, requiredHeight: number): number {
  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY + requiredHeight > pageHeight - MARGIN_BOTTOM) {
    doc.addPage();
    return MARGIN_TOP;
  }
  return currentY;
}

function addPageHeader(doc: jsPDF, companyName: string, pageNum: number): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFontSize(FONTS.tiny);
  doc.setTextColor(...COLORS.textLight);
  doc.text(cleanText(companyName), MARGIN_LEFT, 10);
  doc.text(`Page ${pageNum}`, pageWidth - MARGIN_RIGHT, 10, { align: 'right' });
}

// The partner (if any) of the document being rendered — read by the footer,
// which is called from many places that do not carry the report data.
const docPreparer = new WeakMap<jsPDF, ReportPreparer>();

function addPageFooter(doc: jsPDF): void {
  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFontSize(FONTS.tiny);
  doc.setTextColor(...COLORS.textLight);
  const preparer = docPreparer.get(doc);
  const footerText = preparer
    ? partnerFooterText(preparer)
    : 'Generated by ComplianceCheck.co.in | This report does not constitute legal advice';
  doc.text(footerText, MARGIN_LEFT, pageHeight - MARGIN_BOTTOM + 5);
}

/** Header-bar colour: the partner's brand colour, else ComplianceCheck blue. */
function brandColor(data: UnifiedReportData): [number, number, number] {
  return hexToRgb(data.preparedBy?.brandColor) ?? COLORS.primary;
}

/**
 * Page-break helper for sections that span pages: when `height` will not fit,
 * close the current page with its footer, start a new one with its header, and
 * return the new y. `page` is mutated so callers keep correct page numbers.
 */
function ensureSpace(
  doc: jsPDF,
  currentY: number,
  height: number,
  companyName: string,
  page: { num: number }
): number {
  if (currentY + height <= doc.internal.pageSize.getHeight() - MARGIN_BOTTOM) return currentY;
  addPageFooter(doc);
  doc.addPage();
  page.num++;
  addPageHeader(doc, companyName, page.num);
  return 20;
}

function isUrl(value: string | undefined): value is string {
  return !!value && /^https?:\/\/\S+$/i.test(value.trim());
}

/**
 * Print "<label>: <value>" — the value is a clickable link when it is a URL,
 * plain text otherwise (some rules name a department rather than a portal).
 * Returns the height used.
 */
function drawLinkLine(doc: jsPDF, label: string, value: string, x: number, y: number, width: number): number {
  const prefix = `${label}: `;
  doc.setTextColor(...COLORS.textLight);
  doc.text(prefix, x, y);
  const prefixWidth = doc.getTextWidth(prefix);
  const text = cleanText(value.trim());
  if (isUrl(value)) {
    doc.setTextColor(...COLORS.primary);
    const shown = doc.splitTextToSize(text, width - prefixWidth)[0] as string;
    doc.textWithLink(shown, x + prefixWidth, y, { url: value.trim() });
    doc.setTextColor(...COLORS.text);
    return 4;
  }
  const lines = doc.splitTextToSize(text, width - prefixWidth);
  doc.text(lines, x + prefixWidth, y);
  doc.setTextColor(...COLORS.text);
  return lines.length * 4;
}

function drawLine(
  doc: jsPDF,
  x1: number,
  y: number,
  x2: number,
  color: [number, number, number] = COLORS.lightGray
): void {
  doc.setDrawColor(...color);
  doc.setLineWidth(0.5);
  doc.line(x1, y, x2, y);
}

// ============================================================================
// PAGE GENERATORS
// ============================================================================

function generateCoverPage(doc: jsPDF, data: UnifiedReportData): number {
  let currentY = 0;

  if (data.preparedBy) {
    drawPartnerCoverHeader(doc, data.preparedBy, brandColor(data));
  } else {
    // Header bar
    doc.setFillColor(...COLORS.primary);
    doc.rect(0, 0, PAGE_WIDTH, 60, 'F');

    // ComplianceCheck branding
    doc.setFontSize(28);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.white);
    doc.text('ComplianceCheck', PAGE_WIDTH / 2, 35, { align: 'center' });

    doc.setFontSize(FONTS.small);
    doc.setFont('helvetica', 'normal');
    doc.text('Pay-as-you-go Compliance Assessments for Indian SMEs', PAGE_WIDTH / 2, 48, {
      align: 'center',
    });
  }

  // Sample banner — only ever set for the public sample reports, so a reader
  // can never mistake a fictional demo for a real company's assessment.
  if (data.isSample) {
    doc.setFillColor(...COLORS.warning);
    doc.rect(0, 60, PAGE_WIDTH, 14, 'F');
    doc.setFontSize(FONTS.body);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.white);
    doc.text('SAMPLE REPORT - FICTIONAL COMPANY, ILLUSTRATIVE ANSWERS', PAGE_WIDTH / 2, 69, {
      align: 'center',
    });
  }

  // Assessment title
  currentY = 90;
  doc.setFontSize(FONTS.title);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.text);
  doc.text(cleanText(data.config.assessmentTitle), PAGE_WIDTH / 2, currentY, {
    align: 'center',
  });

  currentY += 12;
  doc.setFontSize(FONTS.title);
  doc.text(cleanText(data.config.assessmentSubtitle), PAGE_WIDTH / 2, currentY, {
    align: 'center',
  });

  currentY += 16;
  doc.setFontSize(FONTS.body);
  doc.setTextColor(...COLORS.textLight);
  doc.setFont('helvetica', 'normal');
  doc.text(cleanText(data.config.legislationDescription), PAGE_WIDTH / 2, currentY, {
    align: 'center',
  });

  if (data.config.legislationLine2) {
    currentY += 8;
    doc.text(cleanText(data.config.legislationLine2), PAGE_WIDTH / 2, currentY, {
      align: 'center',
    });
  }

  // Prepared for box (half width when a partner's "Prepared By" box sits beside it)
  currentY = 145;
  const forWidth = data.preparedBy ? (CONTENT_WIDTH - 5) / 2 : CONTENT_WIDTH;
  doc.setFillColor(...COLORS.lightGray);
  doc.rect(MARGIN_LEFT, currentY, forWidth, 50, 'F');

  currentY += 5;
  doc.setFontSize(FONTS.small);
  doc.setTextColor(...COLORS.textLight);
  doc.setFont('helvetica', 'normal');
  doc.text('Prepared For', MARGIN_LEFT + 5, currentY);

  currentY += 8;
  doc.setFontSize(FONTS.subheading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.text);
  if (data.preparedBy) {
    const nameLines = (doc.splitTextToSize(cleanText(data.userDetails.companyName), forWidth - 10) as string[]).slice(0, 2);
    doc.text(nameLines, MARGIN_LEFT + 5, currentY);
    currentY += (nameLines.length - 1) * 6;
  } else {
    doc.text(cleanText(data.userDetails.companyName), MARGIN_LEFT + 5, currentY);
  }

  currentY += 8;
  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.textLight);
  const companyInfo = [
    data.userDetails.state,
    data.userDetails.industry || 'N/A',
  ]
    .filter(Boolean)
    .join(' | ');
  doc.text(companyInfo, MARGIN_LEFT + 5, currentY);

  if (data.userDetails.employeeCount) {
    currentY += 6;
    doc.text(`Employees: ${cleanText(data.userDetails.employeeCount)}`, MARGIN_LEFT + 5, currentY);
  }

  if (data.preparedBy) drawPreparedByBox(doc, data.preparedBy, MARGIN_LEFT + forWidth + 5, 145, forWidth);

  // Assessment date
  currentY = 210;
  doc.setFontSize(FONTS.body);
  doc.setTextColor(...COLORS.text);
  doc.text(`Assessment Date: ${formatDate(new Date())}`, MARGIN_LEFT, currentY);
  if (data.config.lastReviewed) {
    doc.setFontSize(FONTS.small);
    doc.setTextColor(...COLORS.textLight);
    doc.text(`Content last reviewed: ${cleanText(data.config.lastReviewed)}`, MARGIN_LEFT, currentY + 6);
    doc.setTextColor(...COLORS.text);
  }

  // Overall score
  currentY += 20;
  doc.setFontSize(FONTS.heading);
  doc.setFont('helvetica', 'bold');
  const scoreColor = getScoreColor(data.overallScore);
  doc.setTextColor(...scoreColor);
  doc.text(`${data.overallScore}%`, MARGIN_LEFT, currentY);

  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);
  doc.text('Overall Compliance Score', MARGIN_LEFT, currentY + 8);

  // Confidential footer
  doc.setFontSize(FONTS.small);
  doc.setTextColor(...COLORS.danger);
  doc.setFont('helvetica', 'bold');
  doc.text(
    data.isSample
      ? 'SAMPLE - Not a real assessment. Take the assessment for your own report.'
      : 'CONFIDENTIAL - For Internal Use Only',
    PAGE_WIDTH / 2,
    PAGE_HEIGHT - 10,
    { align: 'center' }
  );

  return 1;
}

function generateExecutiveSummary(doc: jsPDF, data: UnifiedReportData, pageNum: number): number {
  doc.addPage();
  let currentY = MARGIN_TOP;
  const pageNumber = pageNum + 1;

  // Header
  addPageHeader(doc, data.userDetails.companyName, pageNumber);

  currentY = 20;
  doc.setFontSize(FONTS.heading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Executive Summary', MARGIN_LEFT, currentY);

  // Overall score
  currentY = 50;
  doc.setFontSize(48);
  doc.setFont('helvetica', 'bold');
  const scoreColor = getScoreColor(data.overallScore);
  doc.setTextColor(...scoreColor);
  doc.text(`${data.overallScore}%`, PAGE_WIDTH / 2, currentY, { align: 'center' });

  currentY += 15;
  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);
  doc.text('Overall Compliance Score', PAGE_WIDTH / 2, currentY, { align: 'center' });

  // Risk and penalty boxes
  currentY = 85;
  const boxWidth = (CONTENT_WIDTH - 5) / 2;

  // Risk level box
  doc.setFillColor(...COLORS.danger);
  doc.rect(MARGIN_LEFT, currentY, boxWidth, 25, 'F');
  doc.setFontSize(FONTS.small);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.white);
  doc.text('Risk Level', MARGIN_LEFT + 3, currentY + 6);
  doc.setFontSize(FONTS.body);
  doc.text(cleanText(data.riskLevel), MARGIN_LEFT + 3, currentY + 15);

  // Penalty exposure box
  doc.setFillColor(...COLORS.warning);
  doc.rect(MARGIN_LEFT + boxWidth + 5, currentY, boxWidth, 25, 'F');
  doc.setTextColor(...COLORS.white);
  doc.setFontSize(FONTS.small);
  doc.setFont('helvetica', 'bold');
  doc.text('Penalty Exposure', MARGIN_LEFT + boxWidth + 8, currentY + 6);
  doc.setFontSize(FONTS.body);
  doc.text(cleanText(data.penaltyExposure), MARGIN_LEFT + boxWidth + 8, currentY + 15);

  // Category scores table
  currentY = 125;
  doc.setFontSize(FONTS.subheading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Category-wise Compliance', MARGIN_LEFT, currentY);

  currentY += 12;
  // Table header
  doc.setFillColor(...COLORS.primary);
  doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, 7, 'F');
  doc.setFontSize(FONTS.small);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.white);
  doc.text('Category', MARGIN_LEFT + 2, currentY + 5);
  doc.text('Your score', MARGIN_LEFT + 85, currentY + 5);
  doc.text('Peer avg', MARGIN_LEFT + 115, currentY + 5);
  doc.text('Requirements met', MARGIN_LEFT + 145, currentY + 5);

  currentY += 13;
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);
  doc.setFontSize(FONTS.body);

  for (const category of data.categoryScores) {
    currentY = checkPageBreak(doc, currentY, 8);
    const nameLines = doc.splitTextToSize(cleanText(category.category), 80);
    doc.text(nameLines[0], MARGIN_LEFT + 2, currentY);
    doc.text(`${category.score}%`, MARGIN_LEFT + 85, currentY);
    doc.text(
      category.peerAverage !== undefined ? `${Math.round(category.peerAverage)}%` : '-',
      MARGIN_LEFT + 115,
      currentY
    );
    doc.text(
      category.questionCount > 0 ? `${category.compliantCount}/${category.questionCount}` : '-',
      MARGIN_LEFT + 145,
      currentY
    );
    currentY += 8;
  }

  currentY += 5;
  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Key Findings', MARGIN_LEFT, currentY);

  currentY += 8;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONTS.body);
  doc.setTextColor(...COLORS.text);

  const findings = [
    `Total Compliance Score: ${data.overallScore}%`,
    `Risk Level: ${cleanText(data.riskLevel)}`,
    `Areas Requiring Attention: ${data.actionItems.filter((a) => a.priority === 'high').length} High Priority Items`,
    `Compliant Areas: ${data.compliantItems.length} areas meet requirements`,
  ];

  for (const finding of findings) {
    currentY = checkPageBreak(doc, currentY, 6);
    doc.text(`* ${finding}`, MARGIN_LEFT + 3, currentY);
    currentY += 6;
  }

  // Footer
  addPageFooter(doc);

  return pageNumber;
}

const ACTION_PLAN_BUCKETS: Array<{
  priority: UnifiedActionItem['priority'];
  label: string;
  hint: string;
}> = [
  { priority: 'high', label: 'IMMEDIATE (0-30 days)', hint: 'High priority - highest penalty risk' },
  { priority: 'medium', label: 'SHORT TERM (31-90 days)', hint: 'Medium priority' },
  { priority: 'low', label: 'ONGOING (90+ days)', hint: 'Low priority - improvements and housekeeping' },
];

/**
 * "Your Action Plan" — every action item on one timeline, grouped into
 * 30/60/90-day buckets by priority, each with its legal reference and the
 * portal to act on. The detailed steps follow in the action item pages.
 */
function generateActionPlanPage(doc: jsPDF, data: UnifiedReportData, pageNum: number): number {
  if (data.actionItems.length === 0) return pageNum;

  doc.addPage();
  const page = { num: pageNum + 1 };
  addPageHeader(doc, data.userDetails.companyName, page.num);

  let currentY = 20;
  doc.setFontSize(FONTS.heading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Your Action Plan', MARGIN_LEFT, currentY);

  currentY += 8;
  doc.setFontSize(FONTS.small);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.textLight);
  const intro = doc.splitTextToSize(
    `${data.actionItems.length} actions, in the order to tackle them. Step-by-step instructions, deadlines and penalties for each follow on the next pages.`,
    CONTENT_WIDTH
  );
  doc.text(intro, MARGIN_LEFT, currentY);
  currentY += intro.length * 4 + 4;

  let n = 0;
  for (const bucket of ACTION_PLAN_BUCKETS) {
    const items = data.actionItems.filter((item) => item.priority === bucket.priority);
    if (items.length === 0) continue;

    currentY = ensureSpace(doc, currentY, 36, data.userDetails.companyName, page);

    doc.setFillColor(...getPriorityColor(bucket.priority));
    doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, 8, 'F');
    doc.setFontSize(FONTS.small);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.white);
    doc.text(`${bucket.label}  -  ${items.length} action${items.length === 1 ? '' : 's'}`, MARGIN_LEFT + 2, currentY + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.text(bucket.hint, PAGE_WIDTH - MARGIN_RIGHT - 2, currentY + 5.5, { align: 'right' });
    currentY += 13;

    for (const item of items) {
      n++;
      const titleLines = doc.splitTextToSize(`${n}. ${cleanText(item.title)}`, CONTENT_WIDTH - 4);
      const metaText = [item.category, item.governmentRef].filter(Boolean).map((t) => cleanText(t as string)).join('  |  ');
      doc.setFontSize(FONTS.tiny);
      const metaLines = metaText ? doc.splitTextToSize(metaText, CONTENT_WIDTH - 8) : [];
      const needed = titleLines.length * 5 + metaLines.length * 3.5 + (item.officialLink ? 4 : 0) + 4;

      currentY = ensureSpace(doc, currentY, needed, data.userDetails.companyName, page);

      doc.setFontSize(FONTS.body);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.text);
      doc.text(titleLines, MARGIN_LEFT + 2, currentY);
      currentY += titleLines.length * 5;

      doc.setFontSize(FONTS.tiny);
      doc.setFont('helvetica', 'normal');
      if (metaLines.length > 0) {
        doc.setTextColor(...COLORS.textLight);
        doc.text(metaLines, MARGIN_LEFT + 6, currentY);
        currentY += metaLines.length * 3.5;
      }
      if (item.officialLink) {
        currentY += drawLinkLine(
          doc,
          isUrl(item.officialLink) ? 'Link' : 'Where',
          item.officialLink,
          MARGIN_LEFT + 6,
          currentY,
          CONTENT_WIDTH - 8
        );
      }
      currentY += 3;
    }
    currentY += 3;
  }

  addPageFooter(doc);
  return page.num;
}

/**
 * Appendix listing every legal provision cited in the action items, grouped by
 * category, followed by the Acts the assessment covers.
 */
function generateLegalReferencesPage(doc: jsPDF, data: UnifiedReportData, pageNum: number): number {
  const byCategory = new Map<string, Set<string>>();
  for (const item of data.actionItems) {
    if (!item.governmentRef) continue;
    if (!byCategory.has(item.category)) byCategory.set(item.category, new Set());
    byCategory.get(item.category)!.add(item.governmentRef);
  }
  if (byCategory.size === 0) return pageNum;

  doc.addPage();
  const page = { num: pageNum + 1 };
  addPageHeader(doc, data.userDetails.companyName, page.num);

  let currentY = 20;
  doc.setFontSize(FONTS.heading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Appendix: Legal References', MARGIN_LEFT, currentY);

  currentY += 8;
  doc.setFontSize(FONTS.small);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.textLight);
  doc.text('The provisions behind each gap in this report - useful when briefing your CA or lawyer.', MARGIN_LEFT, currentY);
  currentY += 8;

  const newPageIfNeeded = (height: number) => {
    currentY = ensureSpace(doc, currentY, height, data.userDetails.companyName, page);
  };

  for (const [category, refs] of Array.from(byCategory.entries())) {
    newPageIfNeeded(12);
    doc.setFontSize(FONTS.body);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.text);
    doc.text(cleanText(category), MARGIN_LEFT, currentY);
    currentY += 6;

    doc.setFontSize(FONTS.small);
    doc.setFont('helvetica', 'normal');
    for (const ref of Array.from(refs)) {
      const lines = doc.splitTextToSize(`* ${cleanText(ref)}`, CONTENT_WIDTH - 4);
      newPageIfNeeded(lines.length * 4 + 1);
      doc.text(lines, MARGIN_LEFT + 2, currentY);
      currentY += lines.length * 4 + 1;
    }
    currentY += 3;
  }

  addPageFooter(doc);
  return page.num;
}

/** Height one action item takes below, so it is never cut off at the page bottom. */
function actionItemHeight(doc: jsPDF, item: UnifiedActionItem): number {
  const lines = (text: string, width: number, size: number, style: 'normal' | 'bold' | 'italic') => {
    doc.setFontSize(size);
    doc.setFont('helvetica', style);
    return doc.splitTextToSize(cleanText(text), width).length;
  };
  const w = CONTENT_WIDTH - 4;
  let height = 8 + lines(item.title, w, FONTS.body, 'bold') * 5 + 2;
  height += lines(`"${item.description}"`, w, FONTS.small, 'italic') * 4 + 2 + 5;
  item.remediation.forEach((step, i) => {
    height += lines(`${i + 1}. ${step}`, CONTENT_WIDTH - 8, FONTS.body, 'normal') * 4 + 1;
  });
  if (item.deadline) height += 7;
  if (item.penalty) height += lines(`Penalty: ${item.penalty}`, w, FONTS.small, 'bold') * 4 + 1;
  if (item.governmentRef) height += lines(`Ref: ${item.governmentRef}`, w, FONTS.tiny, 'normal') * 4;
  if (item.officialLink) height += lines(`Where: ${item.officialLink}`, w, FONTS.tiny, 'normal') * 4;
  return height + 3;
}

function generateActionItemsPages(doc: jsPDF, data: UnifiedReportData, pageNum: number): number {
  const priorities = ['high', 'medium', 'low'];
  let currentPageNum = pageNum;

  for (const priority of priorities) {
    const items = data.actionItems.filter((item) => item.priority === priority);
    if (items.length === 0) continue;

    doc.addPage();
    currentPageNum++;
    let currentY = MARGIN_TOP;

    // Header
    addPageHeader(doc, data.userDetails.companyName, currentPageNum);

    // Priority heading
    currentY = 20;
    const priorityLabel = priority.toUpperCase();
    const priorityColor = getPriorityColor(priority);
    doc.setFontSize(FONTS.heading);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...priorityColor);
    doc.text(`${priorityLabel} Priority Action Items`, MARGIN_LEFT, currentY);

    // Subtitle
    currentY += 10;
    doc.setFontSize(FONTS.body);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.textLight);
    const subtitles: { [key: string]: string } = {
      high: 'Address immediately to mitigate compliance risks.',
      medium: 'Address within 30-60 days.',
      low: 'Address as resources permit.',
    };
    doc.text(subtitles[priority], MARGIN_LEFT, currentY);

    currentY += 12;

    // Action items
    for (const item of items) {
      currentY = checkPageBreak(doc, currentY, actionItemHeight(doc, item));

      // Priority badge
      const badgeWidth = 18;
      doc.setFillColor(...priorityColor);
      doc.rect(MARGIN_LEFT, currentY, badgeWidth, 6, 'F');
      doc.setFontSize(FONTS.tiny);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.white);
      doc.text(priorityLabel, MARGIN_LEFT + 2, currentY + 4.5);

      // Category
      doc.setFontSize(FONTS.small);
      doc.setTextColor(...COLORS.textLight);
      doc.setFont('helvetica', 'normal');
      doc.text(cleanText(item.category), MARGIN_LEFT + badgeWidth + 3, currentY + 4.5);

      currentY += 8;

      // Title
      doc.setFontSize(FONTS.body);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.text);
      const titleLines = doc.splitTextToSize(cleanText(item.title), CONTENT_WIDTH - 4);
      doc.text(titleLines, MARGIN_LEFT + 2, currentY);
      currentY += titleLines.length * 5 + 2;

      // Description
      doc.setFontSize(FONTS.small);
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(...COLORS.textLight);
      const descLines = doc.splitTextToSize(`"${cleanText(item.description)}"`, CONTENT_WIDTH - 4);
      doc.text(descLines, MARGIN_LEFT + 2, currentY);
      currentY += descLines.length * 4 + 2;

      // Remediation steps
      doc.setFontSize(FONTS.small);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.text);
      doc.text('Steps to Address:', MARGIN_LEFT + 2, currentY);
      currentY += 5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(FONTS.body);
      for (let i = 0; i < item.remediation.length; i++) {
        const step = `${i + 1}. ${cleanText(item.remediation[i])}`;
        const stepLines = doc.splitTextToSize(step, CONTENT_WIDTH - 8);
        doc.text(stepLines, MARGIN_LEFT + 4, currentY);
        currentY += stepLines.length * 4 + 1;
      }

      // Deadline
      if (item.deadline) {
        currentY += 2;
        doc.setFontSize(FONTS.small);
        doc.setTextColor(...COLORS.textLight);
        doc.text(`Deadline: ${cleanText(item.deadline)}`, MARGIN_LEFT + 2, currentY);
        currentY += 5;
      }

      // Penalty
      if (item.penalty) {
        doc.setFontSize(FONTS.small);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...COLORS.danger);
        const penaltyLines = doc.splitTextToSize(`Penalty: ${cleanText(item.penalty)}`, CONTENT_WIDTH - 4);
        doc.text(penaltyLines, MARGIN_LEFT + 2, currentY);
        currentY += penaltyLines.length * 4 + 1;
      }

      // Government ref
      if (item.governmentRef) {
        doc.setFontSize(FONTS.tiny);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...COLORS.textLight);
        const refLines = doc.splitTextToSize(`Ref: ${cleanText(item.governmentRef)}`, CONTENT_WIDTH - 4);
        doc.text(refLines, MARGIN_LEFT + 2, currentY);
        currentY += refLines.length * 4;
      }

      // Where to act — portal link (or the office to approach)
      if (item.officialLink) {
        doc.setFontSize(FONTS.tiny);
        doc.setFont('helvetica', 'normal');
        currentY += drawLinkLine(
          doc,
          isUrl(item.officialLink) ? 'Link' : 'Where',
          item.officialLink,
          MARGIN_LEFT + 2,
          currentY,
          CONTENT_WIDTH - 4
        );
      }

      currentY += 3;
      drawLine(doc, MARGIN_LEFT, currentY, MARGIN_LEFT + CONTENT_WIDTH);
      currentY += 4;
    }

    // Footer
    addPageFooter(doc);
  }

  return currentPageNum;
}

function generateCompliantAreasPage(doc: jsPDF, data: UnifiedReportData, pageNum: number): number {
  if (data.compliantItems.length === 0) return pageNum;

  doc.addPage();
  const pageNumber = pageNum + 1;
  let currentY = MARGIN_TOP;

  // Header
  addPageHeader(doc, data.userDetails.companyName, pageNumber);

  // Title
  currentY = 20;
  doc.setFontSize(FONTS.heading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.success);
  doc.text(`Compliant Areas (${data.compliantItems.length})`, MARGIN_LEFT, currentY);

  currentY += 10;
  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.textLight);
  const subtitle = `These areas meet ${cleanText(data.config.legislationDescription)} requirements based on your responses`;
  const subtitleLines = doc.splitTextToSize(subtitle, CONTENT_WIDTH);
  doc.text(subtitleLines, MARGIN_LEFT, currentY);
  currentY += subtitleLines.length * 5 + 5;

  // Group by category
  const byCategory: { [key: string]: typeof data.compliantItems } = {};
  for (const item of data.compliantItems) {
    if (!byCategory[item.category]) {
      byCategory[item.category] = [];
    }
    byCategory[item.category].push(item);
  }

  doc.setFontSize(FONTS.body);

  for (const [category, items] of Object.entries(byCategory)) {
    currentY = checkPageBreak(doc, currentY, 8);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.text);
    doc.text(cleanText(category), MARGIN_LEFT, currentY);
    currentY += 7;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.text);

    for (const item of items) {
      currentY = checkPageBreak(doc, currentY, 5);
      doc.setTextColor(...COLORS.success);
      doc.text('[Y]', MARGIN_LEFT + 2, currentY);
      doc.setTextColor(...COLORS.text);
      const text = cleanText(item.text);
      const lines = doc.splitTextToSize(text, CONTENT_WIDTH - 8);
      doc.text(lines, MARGIN_LEFT + 8, currentY);
      currentY += lines.length * 4 + 2;
    }

    currentY += 3;
  }

  // Footer
  addPageFooter(doc);

  return pageNumber;
}

function generateNextStepsPage(doc: jsPDF, data: UnifiedReportData, pageNum: number): number {
  doc.addPage();
  const pageNumber = pageNum + 1;
  let currentY = MARGIN_TOP;

  // Header
  addPageHeader(doc, data.userDetails.companyName, pageNumber);

  // Title
  currentY = 20;
  doc.setFontSize(FONTS.heading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Next Steps & Resources', MARGIN_LEFT, currentY);

  currentY = 30;
  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);
  const introLines = doc.splitTextToSize(
    'Work through Your Action Plan in order, starting with the Immediate items. Re-assess every 6-12 months, or after any change in headcount, premises or state of operation.',
    CONTENT_WIDTH
  );
  doc.text(introLines, MARGIN_LEFT, currentY);
  currentY += introLines.length * 5 + 3;

  // Government Resources
  doc.setFontSize(FONTS.subheading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Government Resources', MARGIN_LEFT, currentY);

  currentY += 8;
  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);

  for (const resource of data.config.resources) {
    currentY = checkPageBreak(doc, currentY, 6);
    doc.setFont('helvetica', 'bold');
    doc.text(cleanText(resource.name), MARGIN_LEFT + 5, currentY);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...COLORS.primary);
    if (isUrl(resource.url)) {
      doc.textWithLink(cleanText(resource.url), MARGIN_LEFT + 5, currentY + 5, { url: resource.url });
    } else {
      doc.text(cleanText(resource.url), MARGIN_LEFT + 5, currentY + 5);
    }
    doc.setTextColor(...COLORS.text);
    currentY += 12;
  }

  // Legislation
  currentY += 3;
  doc.setFontSize(FONTS.subheading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Applicable Legislation', MARGIN_LEFT, currentY);

  currentY += 8;
  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);

  for (const leg of data.config.legislation) {
    currentY = checkPageBreak(doc, currentY, 5);
    doc.text(`* ${cleanText(leg)}`, MARGIN_LEFT + 2, currentY);
    currentY += 5;
  }

  // Key deadlines
  currentY += 3;
  doc.setFontSize(FONTS.subheading);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.primary);
  doc.text('Key Compliance Deadlines', MARGIN_LEFT, currentY);

  currentY += 8;
  doc.setFontSize(FONTS.body);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...COLORS.text);

  for (const deadline of data.config.deadlines) {
    currentY = checkPageBreak(doc, currentY, 5);
    doc.text(`* ${cleanText(deadline.item)}: ${cleanText(deadline.date)}`, MARGIN_LEFT + 2, currentY);
    currentY += 5;
  }

  // Deadline warning
  if (data.config.deadlineWarning) {
    currentY += 5;
    doc.setFillColor(...COLORS.warning);
    doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, 15, 'F');
    doc.setFontSize(FONTS.small);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...COLORS.white);
    doc.text('WARNING', MARGIN_LEFT + 2, currentY + 4);
    doc.setFont('helvetica', 'normal');
    const warningLines = doc.splitTextToSize(
      cleanText(data.config.deadlineWarning.text),
      CONTENT_WIDTH - 4
    );
    doc.text(warningLines, MARGIN_LEFT + 2, currentY + 8);
    currentY += 17;
  }

  // Re-assessment box
  currentY += 3;
  doc.setFillColor(...COLORS.lightGray);
  doc.rect(MARGIN_LEFT, currentY, CONTENT_WIDTH, 20, 'F');
  doc.setFontSize(FONTS.small);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...COLORS.text);
  const preparer = data.preparedBy;
  doc.text(
    preparer ? `Contact ${cleanText(preparer.firmName)}` : 'Schedule Your Next Assessment',
    MARGIN_LEFT + 2,
    currentY + 4
  );
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(FONTS.body);
  const reassessText = preparer
    ? `For help implementing this action plan, or to schedule your next review in 6-12 months, contact ${preparerLine(preparer)}: ${preparerContactLine(preparer)}.`
    : 'We recommend re-assessing your compliance status every 6-12 months. Visit compliancecheck.co.in to schedule your next assessment.';
  const reassessLines = doc.splitTextToSize(cleanText(reassessText), CONTENT_WIDTH - 4);
  doc.text(reassessLines, MARGIN_LEFT + 2, currentY + 9);

  // Disclaimer (starts higher on branded reports: the preparer clause adds lines)
  currentY = PAGE_HEIGHT - (preparer ? 47 : 35);
  doc.setFontSize(FONTS.tiny);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(...COLORS.textLight);
  const disclaimer =
    'Disclaimer: This report is generated based on your responses and should not be construed as legal advice. Please consult with a legal professional for specific compliance guidance.' +
    (preparer ? ` ${PARTNER_DISCLAIMER}` : '');
  const disclaimerLines = doc.splitTextToSize(cleanText(disclaimer), CONTENT_WIDTH);
  doc.text(disclaimerLines, MARGIN_LEFT, currentY);

  // Report metadata
  currentY += disclaimerLines.length * 4 + 2;
  doc.setFontSize(FONTS.tiny);
  doc.setTextColor(...COLORS.textLight);
  doc.text(`Report Generated: ${formatDate(new Date())}`, MARGIN_LEFT, currentY);
  doc.text(`Assessment ID: ${cleanText(data.assessmentId)}`, MARGIN_LEFT, currentY + 4);
  if (data.config.lastReviewed) {
    doc.text(`Content last reviewed: ${cleanText(data.config.lastReviewed)}`, MARGIN_LEFT, currentY + 8);
  }

  // Footer
  addPageFooter(doc);

  return pageNumber;
}

// ============================================================================
// MAIN GENERATOR FUNCTION
// ============================================================================

// Assemble the full report document. Shared by the browser (blob) and the
// server (bytes) output functions so both paths render identical PDFs.
function renderUnifiedReportDoc(data: UnifiedReportData): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  if (data.preparedBy) docPreparer.set(doc, data.preparedBy);

  let pageNum = 0;

  // Generate all pages
  pageNum = generateCoverPage(doc, data);
  pageNum = generateExecutiveSummary(doc, data, pageNum);
  pageNum = generateActionPlanPage(doc, data, pageNum);
  pageNum = generateActionItemsPages(doc, data, pageNum);
  pageNum = generateCompliantAreasPage(doc, data, pageNum);
  pageNum = generateNextStepsPage(doc, data, pageNum);
  void generateLegalReferencesPage(doc, data, pageNum);

  return doc;
}

// Browser output — used for client-side download/email (POSH, local/temp ids).
export function generateUnifiedReportBlob(data: UnifiedReportData): Blob {
  return renderUnifiedReportDoc(data).output('blob');
}

// Server output — used by the server-side PDF route and the email route so the
// emailed attachment is byte-identical to the download.
export function generateUnifiedReportBytes(data: UnifiedReportData): Uint8Array {
  return new Uint8Array(renderUnifiedReportDoc(data).output('arraybuffer'));
}
