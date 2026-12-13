/**
 * Assessment-specific report configurations for the unified PDF generator.
 * Each config defines the titles, resources, legislation, and deadlines
 * that are unique to each assessment type.
 */

import type { ReportConfig } from './unified-report-generator'
import { ASSESSMENT_TYPES, getLastReviewedLabel } from '@/lib/constants/assessment-types'

// ============================================================================
// STATUTORY HEALTH CHECK
// ============================================================================

export const STATUTORY_HEALTH_CONFIG: ReportConfig = {
  lastReviewed: getLastReviewedLabel(ASSESSMENT_TYPES.STATUTORY_HEALTH),
  assessmentTitle: 'Statutory Health Check',
  assessmentSubtitle: 'Assessment Report',
  legislationDescription: 'EPF, ESI, Professional Tax, Gratuity & Bonus Compliance',
  legislationLine2: 'Key Labour Statutes for Indian Businesses',
  filenamePrefix: 'ComplianceCheck-Report',
  resources: [
    { name: 'EPFO Unified Portal', url: 'https://unifiedportal-emp.epfindia.gov.in' },
    { name: 'ESIC Portal', url: 'https://www.esic.gov.in' },
    { name: 'Income Tax (Prof. Tax)', url: 'https://incometaxindia.gov.in' },
    { name: 'Ministry of Labour', url: 'https://labour.gov.in' },
    { name: 'Shram Suvidha Portal', url: 'https://shramsuvidha.gov.in' },
  ],
  legislation: [
    'Employees Provident Funds and Miscellaneous Provisions Act, 1952',
    'Employees State Insurance Act, 1948',
    'Payment of Gratuity Act, 1972',
    'Payment of Bonus Act, 1965',
    'State Professional Tax Acts',
    'Code on Social Security, 2020',
  ],
  deadlines: [
    { item: 'EPF/ESI Monthly Deposit', date: '15th of following month' },
    { item: 'ECR Filing (EPF)', date: '15th of following month' },
    { item: 'ESI Half-yearly Return (Form 6)', date: '11th May / 11th November' },
    { item: 'Professional Tax (Monthly)', date: 'State-specific (typically 21st)' },
    { item: 'Gratuity Payment', date: 'Within 30 days of becoming payable' },
    { item: 'Bonus Payment', date: 'Within 8 months of close of accounting year' },
  ],
}

// ============================================================================
// LABOUR CODE READINESS
// ============================================================================

export const LABOUR_CODE_CONFIG: ReportConfig = {
  lastReviewed: getLastReviewedLabel(ASSESSMENT_TYPES.LABOUR_CODE),
  assessmentTitle: 'Labour Code Readiness',
  assessmentSubtitle: 'Assessment Report',
  legislationDescription: 'India\'s Four New Labour Codes (2019-2020)',
  legislationLine2: 'Code on Wages | Social Security | OSH | Industrial Relations',
  filenamePrefix: 'Labour-Code-Readiness',
  resources: [
    { name: 'Ministry of Labour & Employment', url: 'https://labour.gov.in' },
    { name: 'Shram Suvidha Portal', url: 'https://shramsuvidha.gov.in' },
    { name: 'EPFO Portal', url: 'https://unifiedportal-emp.epfindia.gov.in' },
    { name: 'ESIC Portal', url: 'https://www.esic.gov.in' },
    { name: 'e-Shram Portal', url: 'https://eshram.gov.in' },
  ],
  legislation: [
    'Code on Wages, 2019',
    'Code on Social Security, 2020',
    'Occupational Safety, Health and Working Conditions Code, 2020',
    'Industrial Relations Code, 2020',
  ],
  deadlines: [
    { item: 'Labour Code Implementation', date: 'In force since 21 November 2025' },
    { item: 'Salary Restructuring (50% Basic)', date: 'Immediately (codes already in force)' },
    { item: 'New PF/Gratuity Calculations', date: 'From enforcement date' },
    { item: 'Updated Standing Orders', date: 'Within 6 months of enforcement' },
    { item: 'OSH Compliance', date: 'Immediate upon enforcement' },
  ],
}

// ============================================================================
// DPDP ACT COMPLIANCE
// ============================================================================

export const DPDP_CONFIG: ReportConfig = {
  lastReviewed: getLastReviewedLabel(ASSESSMENT_TYPES.DPDP),
  assessmentTitle: 'DPDP Act Compliance',
  assessmentSubtitle: 'Gap Assessment Report',
  legislationDescription: 'Digital Personal Data Protection Act, 2023',
  legislationLine2: 'DPDP Rules, 2025',
  filenamePrefix: 'DPDP-Gap-Assessment',
  resources: [
    { name: 'MeitY Data Protection Framework', url: 'https://www.meity.gov.in/data-protection-framework' },
    { name: 'Data Protection Board of India', url: 'https://www.dataprotection.gov.in' },
    { name: 'DPDP Act Full Text', url: 'https://www.meity.gov.in/writereaddata/files/Digital%20Personal%20Data%20Protection%20Act%202023.pdf' },
    { name: 'CERT-In (Breach Reporting)', url: 'https://www.cert-in.org.in' },
  ],
  legislation: [
    'Digital Personal Data Protection Act, 2023',
    'DPDP Rules, 2025',
    'Information Technology Act, 2000',
    'IT (Reasonable Security Practices) Rules, 2011',
    'CERT-In Directions (April 2022)',
  ],
  deadlines: [
    { item: 'DPDP Rules notified; Data Protection Board constituted', date: '13 Nov 2025' },
    { item: 'Consent Manager registration (only for would-be Consent Managers)', date: 'Open since 13 Nov 2026' },
    { item: 'DPDP Act Full Compliance (all businesses)', date: '13 May 2027' },
    { item: 'Data Breach Notification to Board', date: 'Within 72 hours of discovery' },
    { item: 'Data Breach Notification to Principal', date: 'Without undue delay' },
    { item: 'Response to Data Erasure Request', date: 'Without unreasonable delay' },
    { item: 'Grievance Redressal Response', date: 'As prescribed by Rules' },
  ],
  deadlineWarning: {
    text: 'DPDP Act compliance deadline: 13 May 2027. All Data Fiduciaries must be fully compliant by this date. Penalties up to Rs. 250 Crore for non-compliance.',
  },
}

// ============================================================================
// STATE-WISE COMPLIANCE
// ============================================================================

export const STATE_WISE_CONFIG: ReportConfig = {
  lastReviewed: getLastReviewedLabel(ASSESSMENT_TYPES.STATE_WISE_COMPLIANCE),
  assessmentTitle: 'State-Wise Compliance',
  assessmentSubtitle: 'Assessment Report',
  legislationDescription: 'Central & State Labour Law Compliance',
  legislationLine2: 'EPF, ESI, Professional Tax, Shops & Establishments',
  filenamePrefix: 'State-Wise-Compliance',
  resources: [
    { name: 'EPFO Portal', url: 'https://unifiedportal-emp.epfindia.gov.in' },
    { name: 'ESIC Portal', url: 'https://www.esic.gov.in' },
    { name: 'Shram Suvidha Portal', url: 'https://shramsuvidha.gov.in' },
    { name: 'Ministry of Labour', url: 'https://labour.gov.in' },
    { name: 'State Labour Dept Portals', url: 'Check your state government website' },
  ],
  legislation: [
    'Employees Provident Funds and Miscellaneous Provisions Act, 1952',
    'Employees State Insurance Act, 1948',
    'Payment of Gratuity Act, 1972',
    'Payment of Bonus Act, 1965',
    'State Professional Tax Acts',
    'State Shops and Establishments Acts',
    'Contract Labour (Regulation and Abolition) Act, 1970',
    'State-specific Labour Welfare Fund Acts',
    'State wage rules under the Code on Wages, 2019 (e.g. Maharashtra Wage Rules, 2026)',
  ],
  deadlines: [
    { item: 'EPF/ESI Monthly Deposit', date: '15th of following month' },
    { item: 'Professional Tax (Monthly)', date: 'State-specific (typically 21st)' },
    { item: 'Shops & Establishments Registration', date: 'Within 30 days of commencement' },
    { item: 'Labour Welfare Fund', date: 'Half-yearly (June 30 / December 31)' },
    { item: 'Maharashtra minimum wage VDA revision', date: 'Twice a year (before 1 April and 1 October)' },
    { item: 'Contract Labour License Renewal', date: 'Before expiry' },
    { item: 'Annual Returns Filing', date: 'January 31 / February 1 (varies by state)' },
  ],
}

// ============================================================================
// POSH ACT COMPLIANCE
// ============================================================================

export const POSH_CONFIG: ReportConfig = {
  lastReviewed: getLastReviewedLabel(ASSESSMENT_TYPES.POSH),
  assessmentTitle: 'POSH Act 2013 Compliance',
  assessmentSubtitle: 'Assessment Report',
  legislationDescription: 'Sexual Harassment of Women at Workplace Act, 2013',
  legislationLine2: 'Prevention, Prohibition and Redressal',
  filenamePrefix: 'POSH-Compliance-Report',
  resources: [
    { name: 'POSH Act, 2013 (Gazette copy, WCD Ministry)', url: 'https://wcd.gov.in/documents/uploaded/1710219823.pdf' },
    { name: 'SHe-Box Portal', url: 'https://shebox.nic.in' },
    { name: 'State Labour Dept Portals', url: 'Check your state government website' },
    { name: 'National Commission for Women', url: 'https://ncw.nic.in' },
  ],
  legislation: [
    'Sexual Harassment of Women at Workplace (Prevention, Prohibition and Redressal) Act, 2013',
    'POSH Rules, 2013',
    'IPC Section 354A (Sexual Harassment)',
    'Companies Act, 2013 (Annual Report Disclosure)',
  ],
  deadlines: [
    { item: 'ICC Annual Report to District Officer', date: 'January 31 annually' },
    { item: 'ICC Board/Company Annual Report', date: 'Before Annual General Meeting' },
    { item: 'ICC Inquiry Completion', date: 'Within 90 days of complaint receipt' },
    { item: 'Action on ICC Recommendations', date: 'Within 60 days of report receipt' },
    { item: 'ICC Member Tenure', date: '3 years (reappointment required)' },
  ],
}

// ============================================================================
// FOOD BUSINESS COMPLIANCE
// ============================================================================

export const FOOD_BUSINESS_CONFIG: ReportConfig = {
  lastReviewed: getLastReviewedLabel(ASSESSMENT_TYPES.FOOD_BUSINESS),
  assessmentTitle: 'Food Business Compliance',
  assessmentSubtitle: 'Assessment Report',
  legislationDescription: 'FSSAI, GST, Fire Safety & Labour Law Compliance',
  legislationLine2: 'Restaurant & Food Service Business',
  filenamePrefix: 'Food-Business-Compliance',
  resources: [
    { name: 'FSSAI FoSCoS Portal', url: 'https://foscos.fssai.gov.in' },
    { name: 'FOSTAC Training', url: 'https://fostac.fssai.gov.in' },
    { name: 'FSSAI Hygiene Rating', url: 'https://hygiene.fssai.gov.in' },
    { name: 'GST Portal', url: 'https://gst.gov.in' },
    { name: 'EPFO Portal', url: 'https://unifiedportal-emp.epfindia.gov.in' },
    { name: 'ESIC Portal', url: 'https://www.esic.gov.in' },
    { name: 'Ministry of Labour', url: 'https://labour.gov.in' },
  ],
  legislation: [
    'Food Safety and Standards Act, 2006',
    'FSS (Licensing and Registration) Regulations, 2011',
    'FSS (Packaging and Labeling) Regulations, 2011',
    'Central Goods and Services Tax Act, 2017',
    'Employees Provident Funds and Miscellaneous Provisions Act, 1952',
    'Employees State Insurance Act, 1948',
    'Payment of Gratuity Act, 1972',
    'Sexual Harassment of Women at Workplace (POSH) Act, 2013',
    'State Shops and Establishments Acts',
    'State Excise Acts (for liquor service)',
    'National Building Code 2016 (Fire Safety)',
  ],
  deadlines: [
    { item: 'FSSAI Annual Return (Form D-1)', date: 'May 31 annually' },
    { item: 'FSSAI License Renewal', date: '30 days before expiry' },
    { item: 'EPF/ESI Monthly Deposit', date: '15th of following month' },
    { item: 'GST Returns (GSTR-1, GSTR-3B)', date: '11th/20th monthly' },
    { item: 'Fire NOC Renewal', date: 'Annually (state-specific)' },
    { item: 'Trade License Renewal', date: 'March 31 annually' },
    { item: 'POSH Annual Report', date: 'January 31' },
  ],
}

// ============================================================================
// GST COMPLIANCE HEALTH CHECK
// ============================================================================

export const GST_COMPLIANCE_CONFIG: ReportConfig = {
  lastReviewed: getLastReviewedLabel(ASSESSMENT_TYPES.GST_COMPLIANCE),
  assessmentTitle: 'GST Compliance Health Check',
  assessmentSubtitle: 'Assessment Report',
  legislationDescription: 'Goods and Services Tax: Registration, Invoicing, ITC, Returns & Notices',
  legislationLine2: 'CGST Act 2017 | IGST Act 2017 | CGST Rules 2017',
  filenamePrefix: 'GST-Compliance-Health-Check',
  resources: [
    { name: 'GST Portal', url: 'https://www.gst.gov.in' },
    { name: 'CBIC GST (Acts, Rules, Notifications, Rates)', url: 'https://cbic-gst.gov.in' },
    { name: 'E-invoice Portal (IRP)', url: 'https://einvoice1.gst.gov.in' },
    { name: 'E-way Bill Portal', url: 'https://ewaybillgst.gov.in' },
    { name: 'GST Search Taxpayer', url: 'https://services.gst.gov.in/services/searchtp' },
  ],
  legislation: [
    'Central Goods and Services Tax Act, 2017',
    'Integrated Goods and Services Tax Act, 2017',
    'Central Goods and Services Tax Rules, 2017',
    'State / UT Goods and Services Tax Acts',
    'GST rate notifications (GST 2.0, effective 22 September 2025)',
  ],
  deadlines: [
    { item: 'GSTR-1 (monthly / QRMP)', date: '11th of next month / 13th after quarter' },
    { item: 'IMS action and GSTR-2B review', date: 'Before the 14th of next month' },
    { item: 'GSTR-3B (monthly / QRMP)', date: '20th of next month / 22nd-24th after quarter' },
    { item: 'CMP-08 (composition)', date: '18th after each quarter' },
    { item: 'GSTR-4 (composition annual)', date: '30 June' },
    { item: 'GSTR-9 / GSTR-9C', date: '31 December' },
    { item: 'Credit notes for the year', date: '30 November after the financial year' },
  ],
}
