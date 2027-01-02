/**
 * State-Wise Compliance Rules for PDF Report Generation
 * Comprehensive rules for all 39 Phase 2 questions with:
 * - Legal references (Act/Section)
 * - Penalties for non-compliance
 * - Deadlines
 * - Step-by-step remediation actions
 * - Official portal links
 * 
 * @version 1.0
 * @created December 31, 2025
 */

import type { ComplianceRule } from '@/types/compliance';
import { LABOUR_CODE_TEXT } from '@/lib/constants/official-links';
import { ESI_LATE_PENALTY, ESI_OLD_DUES_STEP, FSSAI_GENERAL_PENALTY, FSSAI_NO_LICENCE_PENALTY, GRATUITY_UNPAID_PENALTY, IR_OTHER_BREACH_PENALTY, MATERNITY_PENALTY, PF_LATE_PENALTY, PF_OLD_DUES_STEP, SOCIAL_SECURITY_BREACH_PENALTY, SOCIAL_SECURITY_UNREGISTERED_PENALTY } from '@/lib/constants/statutory-penalties';

export type StateWiseComplianceRule = ComplianceRule;

export const STATE_WISE_COMPLIANCE_RULES: Record<string, StateWiseComplianceRule> = {
  // ==========================================================================
  // EPF QUESTIONS (3 questions)
  // ==========================================================================

  EPF_01: {
    questionId: 'EPF_01',
    category: 'Provident Fund',
    requirement: 'EPFO Registration with Active Establishment Code',
    governmentRef: 'Code on Social Security, 2020 - Section 3 and First Schedule (20 or more employees) | EPF Scheme, 2026 - Para 1(3)',
    officialLink: 'https://unifiedportal-emp.epfindia.gov.in',
    deadline: 'Within 1 month of crossing 20 employees threshold',
    penalty: SOCIAL_SECURITY_UNREGISTERED_PENALTY,
    actionIfNonCompliant: [
      'Register immediately on EPFO Unified Portal (unifiedportal-emp.epfindia.gov.in)',
      'Obtain Establishment Code Number by submitting Form 5A',
      'Register all eligible employees (earning up to Rs.25,000/month basic + DA)',
      'Apply for Digital Signature Certificate (DSC) for authorized signatory',
      'Submit establishment details including PAN, registered address, nature of business',
    ],
    actionIfCompliant: 'EPFO registration in order. Ensure annual renewal of Digital Signature Certificate (DSC) and update KYC of authorized signatory when changed.',
  },

  EPF_02: {
    questionId: 'EPF_02',
    category: 'Provident Fund',
    requirement: 'Monthly ECR Filing by 15th',
    governmentRef: 'EPF Scheme, 2026 - Para 20 (due date), Para 23 (damages) and Para 24(2) (monthly ECR)',
    officialLink: 'https://unifiedportal-emp.epfindia.gov.in',
    deadline: '15th of each month for previous month contribution',
    penalty: PF_LATE_PENALTY,
    actionIfNonCompliant: [
      'Generate ECR immediately on EPFO Unified Portal',
      'Calculate arrears: Employee 12% + Employer 12% + Admin 0.5% on Basic + DA',
      PF_OLD_DUES_STEP,
      'Pay using EPFO-approved bank challan (SBI, HDFC, ICICI, PNB)',
      'Update employee UAN details if pending',
      'Set calendar reminders for 10th of each month for ECR preparation',
      'Automate payroll system integration with EPFO portal',
    ],
    actionIfCompliant: 'ECR filing compliant. Maintain 6-year record retention. Reconcile monthly statements.',
  },

  EPF_03: {
    questionId: 'EPF_03',
    category: 'Provident Fund',
    requirement: 'Correct Contribution Rate (12%+12%+0.5%)',
    governmentRef: 'Code on Social Security, 2020 - Section 16 | EPF Scheme, 2026 - Para 18',
    officialLink: 'https://epfindia.gov.in/site_docs/PDFs/Circulars/Y2021-2022/FD_Wage_Ceiling_EDLI_01032021.pdf',
    deadline: 'Continuous compliance with each salary disbursement',
    penalty: `A short contribution is treated as arrears. ${PF_LATE_PENALTY}`,
    actionIfNonCompliant: [
      'Audit current contribution calculation methodology',
      'Verify wage components: Basic + DA must form PF contribution base',
      'Correct rate: Employee 12%, Employer 12% (8.33% EPS + 3.67% EPF), Admin 0.5%, EDLI 0.5%',
      'Recalculate for all employees and deposit differential with interest',
      'Update payroll software configuration',
      'For employees earning above Rs.25,000, offer voluntary higher contribution',
    ],
    actionIfCompliant: 'Contribution rates correct. Monitor for wage revisions that may change contribution calculations.',
  },

  // ==========================================================================
  // ESI QUESTIONS (3 questions)
  // ==========================================================================

  ESI_01: {
    questionId: 'ESI_01',
    category: 'Employees State Insurance',
    requirement: 'ESIC Registration',
    governmentRef: 'Code on Social Security, 2020 - Section 3 and First Schedule (10 or more employees) | Social Security (Central) Rules, 2026 - Rule 5',
    officialLink: 'https://www.esic.gov.in/employer-registration',
    deadline: 'Within 15 days of applicability (10+ employees with wages up to Rs.21,000)',
    penalty: SOCIAL_SECURITY_UNREGISTERED_PENALTY,
    actionIfNonCompliant: [
      'Register online at esic.gov.in using Shram Suvidha Portal credentials',
      'Obtain 17-digit ESIC Code for your establishment',
      'Register all eligible employees (earning up to Rs.21,000/month)',
      'Collect employee family details for IP registration',
      'Link Aadhaar for all insured persons',
      'Display ESIC registration certificate at workplace',
    ],
    actionIfCompliant: 'ESIC registration compliant. File half-yearly returns (Form 6) by 11th May and 11th November. Renew annually.',
  },

  ESI_02: {
    questionId: 'ESI_02',
    category: 'Employees State Insurance',
    requirement: 'Monthly ESI Contribution by 15th',
    governmentRef: 'Code on Social Security, 2020 - Section 29 | ESI (General) Regulations, 2026 - Reg. 19, 21, 22',
    officialLink: 'https://www.esic.gov.in/contribution',
    deadline: '15th of following month',
    penalty: ESI_LATE_PENALTY,
    actionIfNonCompliant: [
      'Calculate contribution arrears: Employee share 0.75% + Employer share 3.25% = 4% of gross wages',
      ESI_OLD_DUES_STEP,
      'Log into ESIC Portal and generate challan',
      'Pay via online banking only (cash/cheque not accepted)',
      'Update monthly contribution details on portal',
      'Automate salary processing to calculate ESI correctly',
      'File contribution through ESIC portal before 15th',
    ],
    actionIfCompliant: 'ESI contributions timely. Maintain records for 5 years. Ensure employees receive IP cards.',
  },

  ESI_03: {
    questionId: 'ESI_03',
    category: 'Employees State Insurance',
    requirement: 'ESI Coverage for Eligible Employees (up to Rs.21,000)',
    governmentRef: 'Code on Social Security, 2020 - Section 2(26) and 2(89) | S.O. 6339(E), 20 Nov 2026 (Rs.21,000 wage ceiling)',
    officialLink: 'https://www.esic.gov.in',
    deadline: 'Immediate enrollment upon joining for eligible employees',
    penalty: 'Employer liable for medical expenses of unregistered employees + penal interest',
    actionIfNonCompliant: [
      'Review employee roster for all earning up to Rs.21,000/month',
      'Identify missed enrollments from date of eligibility',
      'Register all eligible employees on ESIC portal with Aadhaar',
      'Deposit back contributions with applicable interest and damages',
      'Update HR systems to auto-flag ESI-eligible hires',
      'Note: Rs.25,000 ceiling applies for disabled employees',
    ],
    actionIfCompliant: 'All eligible employees covered. Review coverage when salaries cross Rs.21,000 threshold.',
  },

  // ==========================================================================
  // GRATUITY QUESTIONS (2 questions)
  // ==========================================================================

  GRATUITY_01: {
    questionId: 'GRATUITY_01',
    category: 'Gratuity',
    requirement: 'Gratuity Provision/Fund Maintenance',
    governmentRef: 'Code on Social Security, 2020 - Section 53 (duty to pay) and Section 57 (insurance, from the date notified) | Income-tax Act, 2025 - Section 29(1)(c) (gratuity fund deduction)',
    officialLink: 'https://licindia.in/Products/Group-Insurance/Group-Gratuity',
    deadline: 'Provision must be maintained from date of applicability (10+ employees)',
    penalty: GRATUITY_UNPAID_PENALTY,
    actionIfNonCompliant: [
      'Option 1: LIC Group Gratuity Scheme - Most popular, tax-deductible contributions',
      'Option 2: Private insurer plans (ICICI Prudential, HDFC Life, SBI Life)',
      'Option 3: Book reserve method - Create internal accounting provision',
      'Annual provision: approximately 4.81% of salary per employee',
      'Ensure adequate funds when gratuity becomes payable (5 years service)',
      'Consult CFO/CA for tax-optimal funding strategy',
    ],
    actionIfCompliant: 'Gratuity provisioning in place. Review adequacy annually. Update actuarial valuation as required.',
  },

  GRATUITY_02: {
    questionId: 'GRATUITY_02',
    category: 'Gratuity',
    requirement: 'Employment Contract Gratuity Clause',
    governmentRef: 'Code on Social Security, 2020 - Section 53 (replaced the Payment of Gratuity Act, 1972 from 21 Nov 2025)',
    officialLink: LABOUR_CODE_TEXT.SOCIAL_SECURITY,
    deadline: 'All employment contracts must include gratuity terms',
    penalty: 'Disputes and litigation risk; penalty for non-payment under the Act',
    actionIfNonCompliant: [
      'Update all employment contracts to include gratuity entitlement clause',
      'State formula: 15 days wages x years of service (wages = last drawn basic + DA)',
      'Clarify eligibility: 5 years continuous service (current law)',
      'Note: Under new Labour Codes, fixed-term employees eligible after 1 year',
      'Include forfeiture conditions as per Section 53(6) of the Code on Social Security, 2020',
      'Have legal team review updated contract templates',
    ],
    actionIfCompliant: 'Contract gratuity clauses in place. Confirm fixed-term contracts reflect gratuity after 1 year under the Code on Social Security (in force since 21 November 2025).',
  },

  // ==========================================================================
  // PROFESSIONAL TAX QUESTIONS (3 questions)
  // ==========================================================================

  PT_01: {
    questionId: 'PT_01',
    category: 'Professional Tax',
    requirement: 'Professional Tax Registration',
    governmentRef: 'Article 276 of Constitution of India | State-specific PT Acts',
    officialLink: 'Your State Commercial Tax / GST department portal (e.g. mahagst.gov.in for Maharashtra, gst.kar.nic.in for Karnataka)',
    deadline: 'Within 30 days of starting operations in applicable state',
    penalty: 'Varies by state: Rs.5 to Rs.5,000 per month of non-registration + interest',
    actionIfNonCompliant: [
      'Identify which operating states levy Professional Tax',
      'States WITH PT: Maharashtra, Karnataka, West Bengal, Tamil Nadu, Gujarat, Andhra Pradesh, Telangana, Kerala, Assam, Meghalaya, Odisha, Tripura, Sikkim, Jharkhand, Bihar',
      'States WITHOUT PT: Delhi, Haryana, Uttar Pradesh, Rajasthan, Punjab',
      'Register on respective state commercial tax portal',
      'Obtain PTEC (Enrollment Certificate) for company and PTRC (Registration Certificate) for employer',
      'Display registration at workplace as required by state law',
    ],
    actionIfCompliant: 'PT registration in order. Renew as per state requirements (most states have perpetual registration).',
  },

  PT_02: {
    questionId: 'PT_02',
    category: 'Professional Tax',
    requirement: 'PT Deduction as per State Slabs',
    governmentRef: 'State Professional Tax Acts - Deduction schedules',
    officialLink: 'https://mahagst.gov.in/en/professional-tax',
    deadline: 'Monthly deduction from salary',
    penalty: 'Interest 1-2% per month on late deduction + penalties for incorrect deduction',
    actionIfNonCompliant: [
      'Review state-specific PT slabs for salary brackets',
      'Maharashtra: Rs.0 (<Rs.7,500), Rs.175 (Rs.7,500-10,000), Rs.200/300 (>Rs.10,000)',
      'Karnataka: Rs.0 (<Rs.15,000), Rs.200 (>Rs.15,000)',
      'Tamil Nadu: Rs.0 (<Rs.21,000), Rs.135 (Rs.21,000-30,000), Rs.180 (Rs.30,001-45,000), Rs.200 (>Rs.45,000)',
      'Maximum deduction capped at Rs.2,500/year across all states',
      'Configure payroll system to auto-deduct PT from salaries',
    ],
    actionIfCompliant: 'PT deduction configured correctly. Review slabs when state government issues revisions.',
  },

  PT_03: {
    questionId: 'PT_03',
    category: 'Professional Tax',
    requirement: 'PT Return Filing',
    governmentRef: 'State PT Acts - Return filing provisions',
    officialLink: 'Your State Commercial Tax / GST department portal (e.g. mahagst.gov.in for Maharashtra, gst.kar.nic.in for Karnataka)',
    deadline: 'Maharashtra: 30th of following month | Karnataka: 20th | Gujarat: 15th | Others vary',
    penalty: 'Late filing fee + interest 1-2% per month + penalty up to 25% of tax due',
    actionIfNonCompliant: [
      'Identify filing frequency for your state (monthly/quarterly/annually)',
      'Maharashtra: Monthly if PT > Rs.50,000/year, else quarterly',
      'Karnataka: Monthly by 20th',
      'West Bengal: Monthly by 21st',
      'File pending returns with interest and applicable penalties',
      'Maintain Form III-B register of employees liable for PT',
    ],
    actionIfCompliant: 'PT returns filed on time. Reconcile annual return with monthly deductions.',
  },

  // ==========================================================================
  // SHOPS & ESTABLISHMENTS QUESTIONS (3 questions)
  // ==========================================================================

  SE_01: {
    questionId: 'SE_01',
    category: 'Shops & Establishments',
    requirement: 'S&E Act Registration',
    governmentRef: 'State Shops & Commercial Establishments Acts',
    officialLink: 'https://shramsuvidha.gov.in',
    deadline: 'Within 30-60 days of starting business (varies by state)',
    penalty: 'Rs.1,000 to Rs.25,000 depending on state; closure order for continued non-compliance',
    actionIfNonCompliant: [
      'Apply through state-specific portal or Shram Suvidha (for some states)',
      'Maharashtra: Shop and Establishment portal (lbt.midc.gov.in)',
      'Karnataka: Seva Sindhu portal (sevasindhu.karnataka.gov.in)',
      'Delhi: e-District portal (edistrict.delhigovt.nic.in)',
      'Submit establishment details: name, address, nature of business, employees',
      'Pay registration fee (typically Rs.100-500 depending on state)',
      'Obtain registration certificate valid for 1-5 years',
    ],
    actionIfCompliant: 'S&E registration valid. Track renewal date and file amendment if employee count changes significantly.',
  },

  SE_02: {
    questionId: 'SE_02',
    category: 'Shops & Establishments',
    requirement: 'Display of Registration Certificate',
    governmentRef: 'State S&E Acts - Display requirements',
    officialLink: 'https://shramsuvidha.gov.in',
    deadline: 'From date of registration - continuous requirement',
    penalty: 'Rs.500 to Rs.5,000 per instance of inspection finding',
    actionIfNonCompliant: [
      'Print registration certificate in A4 size (color preferred)',
      'Display prominently near main entrance of establishment',
      'Frame the certificate to protect from damage',
      'Ensure visibility to employees and inspecting officers',
      'For multiple premises, display copy at each location',
      'Keep original certificate safely in office records',
    ],
    actionIfCompliant: 'Certificate displayed correctly. Ensure it remains visible and legible. Replace if damaged.',
  },

  SE_03: {
    questionId: 'SE_03',
    category: 'Shops & Establishments',
    requirement: 'Attendance and Wage Records',
    governmentRef: 'State S&E Acts - Record maintenance provisions',
    officialLink: 'https://shramsuvidha.gov.in',
    deadline: 'Daily maintenance; retention as your state prescribes (Maharashtra: 5 years from the last entry)',
    penalty: 'Rs.500 to Rs.10,000 for non-maintenance; evidence issues in labour disputes',
    actionIfNonCompliant: [
      'Implement attendance tracking system (biometric/digital preferred)',
      'Maintain register of employees with joining date, designation, wage',
      'Record daily attendance with in-time and out-time',
      'Document overtime hours separately',
      'Maintain wage register with deductions (PF, ESI, PT)',
      'Keep records for the period your state prescribes (Maharashtra: 5 years from the last entry under the Maharashtra Wage Rules, 2026)',
    ],
    actionIfCompliant: 'Records maintained properly. Digitize for easy retrieval during inspections. Backup regularly.',
  },

  SE_04: {
    questionId: 'SE_04',
    category: 'Shops & Establishments',
    requirement: 'Kerala S&E Registration Renewal for 2026-27',
    governmentRef: 'Kerala Shops and Commercial Establishments Act | Kerala Labour Department notice, 6 Nov 2026',
    officialLink: 'Kerala Labour Department (Office of the Labour Commissioner)',
    deadline: 'Renew for 2026-27 as directed by the Kerala Labour Department (notice dated 6 November 2026)',
    penalty: 'Penalties as prescribed under the Kerala Shops and Commercial Establishments Act',
    actionIfNonCompliant: [
      'Check the validity of your current Kerala Shops and Commercial Establishments registration',
      'Apply for renewal for 2026-27 through the Kerala Labour Department',
      'Update employee count and establishment details in the renewal',
      'Display the renewed registration certificate at the premises',
      'Repeat for each Kerala establishment you operate',
    ],
    actionIfCompliant: 'Registration renewed for 2026-27. Note the next renewal date in your compliance calendar.',
  },

  // ==========================================================================
  // MAHARASHTRA WAGE RULES, 2026 (5 questions, Maharashtra only)
  // Notified 5 Nov 2026 under the Code on Wages, 2019; in force from
  // publication. Rule numbers are deliberately not cited until verified.
  // ==========================================================================

  MH_WAGE_01: {
    questionId: 'MH_WAGE_01',
    category: 'Maharashtra Wage Rules',
    requirement: 'Maharashtra Minimum Wage by Skill Category (incl. VDA)',
    governmentRef: 'Maharashtra Wage Rules, 2026 | Code on Wages, 2019',
    officialLink: 'Maharashtra Labour Department (Office of the Commissioner of Labour)',
    deadline: 'In force from 5 November 2026; VDA revised before 1 April and 1 October each year',
    penalty: 'Penalties as prescribed under the Code on Wages, 2019',
    actionIfNonCompliant: [
      'Note: the Maharashtra Wage Rules, 2026 replace the Maharashtra Minimum Wages Rules, 1963 and the Maharashtra Payment of Wages Rules, 1963',
      'Classify every worker as highly skilled, skilled, semi-skilled or unskilled',
      'Compare each worker\'s pay with the notified daily minimum wage plus the current VDA for their category',
      'Convert correctly: hourly rate = daily rate / 8; monthly rate = daily rate x 26',
      'Pay any shortfall and update payroll rates',
      'Set reminders to apply each VDA revision (published before 1 April and 1 October)',
    ],
    actionIfCompliant: 'Minimum wages met. Re-check rates after every VDA revision (before 1 April and 1 October).',
  },

  MH_WAGE_02: {
    questionId: 'MH_WAGE_02',
    category: 'Maharashtra Wage Rules',
    requirement: 'Working Hours, Weekly Rest and Overtime',
    governmentRef: 'Maharashtra Wage Rules, 2026 | Code on Wages, 2019',
    officialLink: 'Maharashtra Labour Department (Office of the Commissioner of Labour)',
    deadline: 'In force from 5 November 2026 - continuous compliance',
    penalty: 'Penalties as prescribed under the Code on Wages, 2019',
    actionIfNonCompliant: [
      'Fix the normal working day at 8 hours for daily-wage employees and cap the week at 48 hours',
      'Give every employee a weekly rest day',
      'When an employee works on the rest day, grant compensatory leave',
      'Pay overtime at least at 2x the normal rate',
      'Record hours, rest days, compensatory leave and overtime in the attendance and overtime registers',
    ],
    actionIfCompliant: 'Hours, rest days and overtime in order. Review the overtime register monthly.',
  },

  MH_WAGE_03: {
    questionId: 'MH_WAGE_03',
    category: 'Maharashtra Wage Rules',
    requirement: 'Wage Slips On or Before Payday',
    governmentRef: 'Maharashtra Wage Rules, 2026 | Code on Wages, 2019',
    officialLink: 'Maharashtra Labour Department (Office of the Commissioner of Labour)',
    deadline: 'Every wage period - on or before payday',
    penalty: 'Penalties as prescribed under the Code on Wages, 2019',
    actionIfNonCompliant: [
      'Generate a wage slip for every employee each wage period',
      'Issue it on or before the day wages are paid (paper or electronic)',
      'Keep a copy or delivery record for inspection',
    ],
    actionIfCompliant: 'Wage slips issued on time. Keep delivery records with the wage register.',
  },

  MH_WAGE_04: {
    questionId: 'MH_WAGE_04',
    category: 'Maharashtra Wage Rules',
    requirement: 'Deductions Capped at 50% of Wages, With Show-Cause Notice',
    governmentRef: 'Maharashtra Wage Rules, 2026 | Code on Wages, 2019',
    officialLink: 'Maharashtra Labour Department (Office of the Commissioner of Labour)',
    deadline: 'Every wage period - continuous compliance',
    penalty: 'Penalties as prescribed under the Code on Wages, 2019',
    actionIfNonCompliant: [
      'Cap total deductions in any wage period at 50% of wages',
      'Recover any excess in later wage periods instead of the same period',
      'Before any deduction as a penalty or for loss, issue a written or electronic show-cause notice',
      'Give the employee a chance to reply, and record the reply and the decision',
      'Configure payroll to block deductions above the 50% cap',
    ],
    actionIfCompliant: 'Deductions within limits. Keep show-cause notices and replies on file.',
  },

  MH_WAGE_05: {
    questionId: 'MH_WAGE_05',
    category: 'Maharashtra Wage Rules',
    requirement: 'Registers Kept 5 Years From Last Entry',
    governmentRef: 'Maharashtra Wage Rules, 2026 | Code on Wages, 2019',
    officialLink: 'Maharashtra Labour Department (Office of the Commissioner of Labour)',
    deadline: 'Ongoing - retain each register for 5 years from its last entry',
    penalty: 'Penalties as prescribed under the Code on Wages, 2019',
    actionIfNonCompliant: [
      'Maintain employee, wage, overtime and attendance registers',
      'Physical or electronic registers are both allowed',
      'Retain each register for 5 years from the date of its last entry',
      'Back up electronic registers and restrict edits after payroll closes',
    ],
    actionIfCompliant: 'Registers complete. Check the 5-year retention before archiving or deleting any record.',
  },

  // ==========================================================================
  // POSH QUESTIONS (3 questions)
  // ==========================================================================

  POSH_01: {
    questionId: 'POSH_01',
    category: 'Prevention of Sexual Harassment',
    requirement: 'Internal Complaints Committee (ICC) Constitution',
    governmentRef: 'POSH Act, 2013 - Section 4',
    officialLink: 'https://wcd.gov.in/documents/uploaded/1710219823.pdf',
    deadline: 'Within 30 days of establishment having 10+ employees',
    penalty: 'First offense: Rs.50,000 fine | Repeat offense: Fine doubles + license cancellation',
    actionIfNonCompliant: [
      'Constitute ICC with minimum 4 members:',
      '- Presiding Officer: Senior woman employee',
      '- Minimum 2 members from employees (preferably committed to women cause)',
      '- 1 external member from NGO/association committed to women issues',
      'Women must constitute at least 50% of ICC members',
      'Issue formal order constituting ICC with 3-year term',
      'Notify ICC details to all employees via email and notice board',
    ],
    actionIfCompliant: 'ICC properly constituted. Track member terms and reconstitute before expiry. Update when members change.',
  },

  POSH_02: {
    questionId: 'POSH_02',
    category: 'Prevention of Sexual Harassment',
    requirement: 'Annual POSH Awareness Training',
    governmentRef: 'POSH Act, 2013 - Section 19(c) | POSH Rules, 2013',
    officialLink: 'https://wcd.gov.in/documents/uploaded/1710219823.pdf',
    deadline: 'Annual training for all employees; induction training for new joiners',
    penalty: 'Included in overall POSH compliance penalties; evidence of negligence in complaints',
    actionIfNonCompliant: [
      'Engage certified POSH trainer or reputed HR consulting firm',
      'Training must cover: definition of sexual harassment, types of harassment',
      'Include complaint filing process and role of ICC',
      'Explain consequences of harassment for perpetrators',
      'Training for ICC members on inquiry procedures',
      'Document attendance and maintain training records for 3 years',
      'Online training acceptable but maintain completion certificates',
    ],
    actionIfCompliant: 'Training conducted annually. Schedule next training and maintain refresher calendar.',
  },

  POSH_03: {
    questionId: 'POSH_03',
    category: 'Prevention of Sexual Harassment',
    requirement: 'Annual POSH Report Filing',
    governmentRef: 'POSH Act, 2013 - Section 21 | POSH Rules, 2013 - Rule 14',
    officialLink: 'https://shebox.nic.in',
    deadline: 'January 31 of each year for previous calendar year',
    penalty: 'Non-filing included in POSH violation penalties; adverse audit observations',
    actionIfNonCompliant: [
      'Prepare annual report with: number of complaints received, disposed, pending',
      'Include nature of action taken in each case',
      'File report with District Officer (usually District Collector/Magistrate)',
      'Register on SHe-Box portal for centralized complaint tracking',
      'Include report in company annual report/Board report',
      'Maintain copy of filed report for inspection',
    ],
    actionIfCompliant: 'Annual report filed on time. Maintain records of all reports filed for compliance history.',
  },

  // ==========================================================================
  // MATERNITY BENEFIT QUESTIONS (2 questions)
  // ==========================================================================

  MATERNITY_01: {
    questionId: 'MATERNITY_01',
    category: 'Maternity Benefits',
    requirement: '26 Weeks Paid Maternity Leave',
    governmentRef: 'Code on Social Security, 2020 - Section 60 (replaced the Maternity Benefit Act, 1961 from 21 Nov 2025)',
    officialLink: LABOUR_CODE_TEXT.SOCIAL_SECURITY,
    deadline: 'In force (26 weeks since 1 April 2017; now Code on Social Security s.60)',
    penalty: MATERNITY_PENALTY,
    actionIfNonCompliant: [
      'Update maternity leave policy to provide 26 weeks for first two children',
      '12 weeks for third child onwards',
      '12 weeks for adoptive and commissioning mothers (child below 3 months)',
      'Leave can start up to 8 weeks before expected delivery',
      'Medical bonus of Rs.3,500 if employer does not provide pre/post-natal care',
      'Work from home after maternity leave may be allowed by mutual agreement where the work permits (s.60(5)); it is not mandatory',
      'Communicate updated policy to all female employees',
    ],
    actionIfCompliant: 'Maternity policy compliant. Ensure HR team trained on implementation. Track leave utilization.',
  },

  MATERNITY_02: {
    questionId: 'MATERNITY_02',
    category: 'Maternity Benefits',
    requirement: 'Creche Facility (50+ employees)',
    governmentRef: 'Code on Social Security, 2020 - Section 67 | Social Security (Central) Rules, 2026 - Rule 37',
    officialLink: 'https://labour.gov.in',
    deadline: 'From date organization crosses 50 employees threshold',
    penalty: SOCIAL_SECURITY_BREACH_PENALTY,
    actionIfNonCompliant: [
      'Option 1: In-house creche within prescribed distance from workplace',
      'Option 2: Tie-up with common creche facility in the locality',
      'Option 3: Creche allowance as interim arrangement (document approval)',
      'Creche must cater to children below 6 years of age',
      'Allow mother 4 visits per day to creche (including rest interval)',
      'Maintain creche with trained attendants and adequate facilities',
    ],
    actionIfCompliant: 'Creche facility available. Ensure quality standards and communicate facility details to employees.',
  },

  // ==========================================================================
  // GST QUESTIONS (3 questions)
  // ==========================================================================

  GST_01: {
    questionId: 'GST_01',
    category: 'Goods & Services Tax',
    requirement: 'GSTR-1 and GSTR-3B Timely Filing',
    governmentRef: 'CGST Act, 2017 - Section 37 (GSTR-1) & Section 39 (GSTR-3B)',
    officialLink: 'https://www.gst.gov.in',
    deadline: 'GSTR-1: 11th of following month | GSTR-3B: 20th of following month',
    penalty: 'Late fee: Rs.50/day (Rs.20 for nil return) capped at Rs.10,000 + 18% interest p.a.',
    actionIfNonCompliant: [
      'Log into GST portal and file pending GSTR-1 (outward supplies)',
      'Then file GSTR-3B (summary return with tax payment)',
      'Pay late fee and interest calculated automatically by portal',
      'Set up auto-drafted GSTR-1 from e-invoicing (if applicable)',
      'Use GST accounting software for automated return preparation',
      'Assign dedicated resource for GST compliance calendar',
    ],
    actionIfCompliant: 'GST returns filed on time. Reconcile with GSTR-2B monthly. Prepare for annual return by December.',
  },

  GST_02: {
    questionId: 'GST_02',
    category: 'Goods & Services Tax',
    requirement: 'ITC Reconciliation with GSTR-2B',
    governmentRef: 'CGST Act, 2017 - Section 16(2)(aa) | CGST Rules - Rule 36(4)',
    officialLink: 'https://www.gst.gov.in',
    deadline: 'Monthly reconciliation before GSTR-3B filing',
    penalty: 'Denial of ITC during assessment; interest on wrongly claimed ITC',
    actionIfNonCompliant: [
      'Download GSTR-2B from GST portal (auto-generated from supplier filings)',
      'Compare with purchase register and ITC claimed in books',
      'Identify mismatches: invoices not uploaded by suppliers, GSTIN errors',
      'Follow up with suppliers to correct their GSTR-1',
      'Reverse ineligible ITC in GSTR-3B',
      'Implement vendor GST compliance monitoring system',
    ],
    actionIfCompliant: 'ITC reconciliation in place. Consider vendor rating based on GST compliance.',
  },

  GST_03: {
    questionId: 'GST_03',
    category: 'Goods & Services Tax',
    requirement: 'E-Invoicing for Turnover Above Rs.5 Crore',
    governmentRef: 'CGST Notification 13/2020 (as amended, incl. Notification 04/2026) | Rule 48(4)',
    officialLink: 'https://einvoice.gst.gov.in',
    deadline: 'Mandatory from respective applicability date based on turnover',
    penalty: 'Invoice treated as invalid; denial of ITC to recipient; Rs.10,000 penalty per invoice',
    actionIfNonCompliant: [
      'Register on e-Invoice portal (einvoice.gst.gov.in)',
      'Integrate billing software with GST e-Invoice API',
      'Generate IRN (Invoice Reference Number) before printing invoice',
      'Print QR code on all B2B invoices',
      'From 1 January 2027, also generate an IRN for self-invoices on reverse-charge purchases from unregistered suppliers and for import of services',
      'Cannot upload invoice to e-invoice portal after 30 days',
      'Train accounts team on e-invoicing workflow',
    ],
    actionIfCompliant: 'E-invoicing implemented. Ensure 100% compliance for all B2B invoices. From 1 January 2027, extend it to self-invoices on reverse-charge purchases from unregistered suppliers and to import of services.',
  },

  // ==========================================================================
  // MSME PAYMENT QUESTIONS (2 questions)
  // ==========================================================================

  MSME_01: {
    questionId: 'MSME_01',
    category: 'MSME Payment Compliance',
    requirement: 'MSME Supplier Verification',
    governmentRef: 'MSME Development Act, 2006 - Section 15 | Income-tax Act, 2025 - Section 37(2)(g)',
    officialLink: 'https://udyamregistration.gov.in',
    deadline: 'Verification required before each transaction with new supplier',
    penalty: 'Loss of tax deduction for payments delayed beyond 45 days',
    actionIfNonCompliant: [
      'Create process to verify Udyam Registration of suppliers',
      'Check on udyamregistration.gov.in using UDYAM number or GSTIN',
      'Maintain updated list of MSME-registered suppliers',
      'Include MSME status field in vendor master',
      'Request Udyam certificate from new suppliers during onboarding',
      'Periodically verify existing supplier MSME status',
    ],
    actionIfCompliant: 'MSME verification process in place. Maintain audit trail for tax assessment purposes.',
  },

  MSME_02: {
    questionId: 'MSME_02',
    category: 'MSME Payment Compliance',
    requirement: 'Payment to MSME within 45 Days',
    governmentRef: 'MSME Development Act, 2006 - Section 15 (time limit) and Section 16 (interest) | Income-tax Act, 2025 - Section 37(2)(g)',
    officialLink: 'https://samadhaan.msme.gov.in',
    deadline: '45 days from acceptance of goods/services (or agreed date if written)',
    penalty: 'Compound interest at 3x bank rate + Loss of expense deduction for income tax if paid after 45 days',
    actionIfNonCompliant: [
      'Review current payment cycles for MSME suppliers',
      'Identify payments pending beyond 45 days',
      'Pay compound interest on delayed payments as per Section 16',
      'Revise payment terms in contracts with MSME suppliers',
      'Configure ERP/accounting system for MSME payment alerts',
      'Monitor via MSME Samadhaan portal for complaints',
      'Budget for faster cash flow to meet 45-day requirement',
    ],
    actionIfCompliant: 'MSME payment timeline compliant. Critical for FY 2024-25 onwards because late payments delay the tax deduction (Income-tax Act, 2025 s.37(2)(g)).',
  },

  // ==========================================================================
  // DPDP QUESTIONS (3 questions)
  // ==========================================================================

  DPDP_01: {
    questionId: 'DPDP_01',
    category: 'Digital Personal Data Protection',
    requirement: 'Clear, Specific Consent Before Data Collection',
    governmentRef: 'DPDP Act 2023 - Section 6',
    officialLink: 'https://www.meity.gov.in/data-protection-framework',
    deadline: 'Full compliance by May 13, 2027',
    penalty: 'Up to Rs.50 Crore for failure to obtain valid consent',
    actionIfNonCompliant: [
      'Implement granular consent mechanism for each data processing purpose',
      'Consent must be: free, specific, informed, unconditional, unambiguous',
      'Cannot use pre-ticked boxes or bundled consent',
      'Provide option to withdraw consent as easily as it was given',
      'Maintain consent records with timestamp and version of privacy notice',
      'Review third-party SDKs and forms for consent compliance',
    ],
    actionIfCompliant: 'Consent mechanism in place. Review annually and update when new processing purposes added.',
  },

  DPDP_02: {
    questionId: 'DPDP_02',
    category: 'Digital Personal Data Protection',
    requirement: 'Privacy Notice in Simple, Clear Language',
    governmentRef: 'DPDP Act 2023 - Section 5 | DPDP Rules 2025 - Rule 3',
    officialLink: 'https://www.meity.gov.in/data-protection-framework',
    deadline: 'Full compliance by May 13, 2027',
    penalty: 'Up to Rs.50 Crore for inadequate notice',
    actionIfNonCompliant: [
      'Draft privacy notice in simple language (avoid legal jargon)',
      'Must include: what data collected, purpose, how long retained',
      'Explain how to exercise rights (access, correction, deletion)',
      'Provide contact details of Data Protection Officer (if applicable)',
      'Make available in English and regional languages if user base requires',
      'Display prominently on website/app at point of data collection',
      'Update notice when processing purposes change',
    ],
    actionIfCompliant: 'Privacy notice published. Review quarterly for accuracy. Maintain version history.',
  },

  DPDP_03: {
    questionId: 'DPDP_03',
    category: 'Digital Personal Data Protection',
    requirement: 'Data Principal Rights (Access, Correction, Deletion)',
    governmentRef: 'DPDP Act 2023 - Section 11-13 | DPDP Rules 2025 - Rule 14',
    officialLink: 'https://www.meity.gov.in/data-protection-framework',
    deadline: 'Full compliance by May 13, 2027; respond to requests within reasonable time',
    penalty: 'Up to Rs.50 Crore for failure to enable rights exercise',
    actionIfNonCompliant: [
      'Create self-service portal for users to access their data',
      'Implement correction/update functionality for user profiles',
      'Enable deletion/erasure request mechanism',
      'Respond to requests within reasonable time (typically 30 days)',
      'Maintain log of all rights requests and responses',
      'Train customer support on handling data rights requests',
      'Document exceptions where rights cannot be exercised (legal obligation, etc.)',
    ],
    actionIfCompliant: 'Rights mechanism functional. Monitor request volumes and response times. Report in annual compliance.',
  },

  // ==========================================================================
  // LABOUR CODE READINESS QUESTIONS (4 questions)
  // ==========================================================================

  LC_01: {
    questionId: 'LC_01',
    category: 'Labour Codes Readiness',
    requirement: 'Wage Structure Compliance (50% Basic + DA)',
    governmentRef: 'Code on Wages 2019 - Section 2(y) definition of wages',
    officialLink: LABOUR_CODE_TEXT.WAGES,
    deadline: 'Now - the Labour Codes have applied since 21 November 2025',
    penalty: 'Non-compliant wage structure affects PF, Gratuity, Bonus calculations; risk of back claims',
    actionIfNonCompliant: [
      'Audit current salary structure for all employees',
      'Under new definition: Basic + DA must be minimum 50% of total remuneration',
      'If excluded components exceed 50% of total pay, the excess is added back to wages for gratuity, PF and other statutory benefits',
      'Allowances excluded from wages: HRA, conveyance, overtime, gratuity, bonus, commissions',
      'Restructure CTC to ensure compliance (may increase statutory contributions)',
      'Model financial impact: higher PF/Gratuity cost vs non-compliance risk',
      'Communicate salary restructuring to employees with benefits explanation',
    ],
    actionIfCompliant: 'Wage structure already compliant. Document current structure for audit readiness.',
  },

  LC_02: {
    questionId: 'LC_02',
    category: 'Labour Codes Readiness',
    requirement: 'Grievance Redressal Committee (20+ employees)',
    governmentRef: 'Industrial Relations Code 2020 - Section 4',
    officialLink: LABOUR_CODE_TEXT.INDUSTRIAL_RELATIONS,
    deadline: 'Now - the Labour Codes have applied since 21 November 2025',
    penalty: `${IR_OTHER_BREACH_PENALTY}; adverse impact in industrial disputes`,
    actionIfNonCompliant: [
      'Constitute Grievance Redressal Committee with equal representation',
      'Include management representatives and worker representatives',
      'Chairperson to be elected from members',
      'Establish written grievance procedure with timelines',
      'Grievance to be addressed within 30 days of receipt',
      'Appeal mechanism to appropriate authority if unresolved',
      'Maintain records of all grievances and resolutions',
    ],
    actionIfCompliant: 'GRC in place. Review procedures for alignment with the IR Code requirements.',
  },

  LC_03: {
    questionId: 'LC_03',
    category: 'Labour Codes Readiness',
    requirement: 'Updated Employment Contracts',
    governmentRef: 'OSH Code 2020 - Section 6(1)(f) (appointment letters) | Code on Wages 2019 - Section 2(y) (definition of wages)',
    officialLink: 'https://labour.gov.in',
    deadline: 'Now - the Labour Codes have applied since 21 November 2025',
    penalty: 'Contractual disputes; non-compliance with new definitions',
    actionIfNonCompliant: [
      'Review employment contract templates for new definitions',
      'Wages: new definition with 50% basic + DA rule',
      'Worker: now includes sales/supervisory up to Rs.18,000/month',
      'Working hours: max 8 hours/day, flexibility in 4-day week',
      'Fixed-term: equal benefits, gratuity after 1 year',
      'Retrenchment: new thresholds (300 workers for prior approval)',
      'Engage legal counsel for comprehensive contract review',
    ],
    actionIfCompliant: 'Contracts updated. Maintain version control and reissue contracts whenever wage terms change.',
  },

  LC_04: {
    questionId: 'LC_04',
    category: 'Labour Codes Readiness',
    requirement: 'Unified Register Maintenance',
    governmentRef: 'Code on Wages 2019 - Section 50 | OSH Code 2020 - Section 33 | Code on Social Security 2020 - Section 123',
    officialLink: 'https://shramsuvidha.gov.in',
    deadline: 'Now - the Labour Codes have applied since 21 November 2025',
    penalty: 'Fine for non-maintenance of registers; inspection findings',
    actionIfNonCompliant: [
      'Labour Codes replace 29 labour laws with 4 unified codes',
      'Unified register replaces multiple separate registers',
      'Single annual return instead of multiple returns',
      'Update HR/Payroll systems for unified format',
      'Register via Shram Suvidha Portal for single registration',
      'Train HR team on new compliance requirements',
      'Maintain digital records for easy inspection access',
    ],
    actionIfCompliant: 'Ready for unified compliance. Monitor MoL notifications for final register formats.',
  },

  // ==========================================================================
  // FSSAI QUESTIONS (2 questions) - Food & Beverage Industry
  // ==========================================================================

  FSSAI_01: {
    questionId: 'FSSAI_01',
    category: 'Food Safety (FSSAI)',
    requirement: 'Valid FSSAI License/Registration',
    governmentRef: 'Food Safety and Standards Act, 2006 - Section 31 | FSS (Licensing) Regulations 2011',
    officialLink: 'https://foscos.fssai.gov.in',
    deadline: 'Before commencing food business operations',
    penalty: FSSAI_NO_LICENCE_PENALTY,
    actionIfNonCompliant: [
      'Determine license type based on annual turnover:',
      'Registration: turnover up to Rs.1.5 crore (Rs.100 a year)',
      'State License: turnover above Rs.1.5 crore and up to Rs.50 crore',
      'Central License: turnover above Rs.50 crore, and for the head office if you run food businesses in 2 or more states',
      'Apply on FoSCoS portal (foscos.fssai.gov.in)',
      'Submit Food Safety Management System (FSMS) plan',
      'Undergo inspection if required for license category',
    ],
    actionIfCompliant: 'FSSAI licenses no longer expire. Pay the annual fee on time: a missed fee suspends the license. Maintain hygiene standards.',
  },

  FSSAI_02: {
    questionId: 'FSSAI_02',
    category: 'Food Safety (FSSAI)',
    requirement: 'FSSAI License Display on Products and Premises',
    governmentRef: 'FSS (Licensing and Registration) Regulations 2011 - Regulation 2.1.4(6) (premises) | FSS (Labelling and Display) Regulations 2020 (products)',
    officialLink: 'https://foscos.fssai.gov.in',
    deadline: 'From date of license - continuous requirement',
    penalty: `Premises: ${FSSAI_GENERAL_PENALTY}. Product labels: penalty up to Rs.3 lakh for misbranded food (s.52)`,
    actionIfNonCompliant: [
      'Print 14-digit FSSAI license number on all product packaging',
      'Display FSSAI logo along with license number',
      'Display license certificate at business premises',
      'Include license number on menus (for restaurants/cloud kitchens)',
      'Add to website footer and online ordering platforms',
      'Train kitchen staff on compliance requirements',
    ],
    actionIfCompliant: 'License displayed correctly. Regular audits for packaging compliance. Update when license details change.',
  },

  // ==========================================================================
  // FINTECH QUESTIONS (2 questions) - Fintech Industry
  // ==========================================================================

  FINTECH_01: {
    questionId: 'FINTECH_01',
    category: 'Fintech Regulatory',
    requirement: 'RBI License for Financial Services',
    governmentRef: 'RBI Act 1934 | Current RBI directions for NBFCs and payment aggregators (rbi.org.in)',
    officialLink: 'https://www.rbi.org.in',
    deadline: 'Before commencing regulated financial services',
    penalty: 'Up to Rs.1 Crore + imprisonment up to 10 years for operating without license',
    actionIfNonCompliant: [
      'Identify applicable license type:',
      'NBFC: Net owned fund Rs.2 Crore minimum',
      'Payment Aggregator (PA): Net worth Rs.15 Crore (Rs.25 Crore by March 2025)',
      'Account Aggregator (AA): Rs.2 Crore net worth',
      'Apply through RBI COSMOS portal',
      'Engage compliance officer and statutory auditor',
      'Implement required technology and security infrastructure',
      'Consider Regulatory Sandbox participation for innovation',
    ],
    actionIfCompliant: 'RBI license valid. Maintain minimum net worth. File quarterly/annual returns on time.',
  },

  FINTECH_02: {
    questionId: 'FINTECH_02',
    category: 'Fintech Regulatory',
    requirement: 'RBI Digital Lending Guidelines Compliance',
    governmentRef: 'Current RBI directions on digital lending (rbi.org.in)',
    officialLink: 'https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12382',
    deadline: 'In effect from September 2022 (existing guidelines)',
    penalty: 'License revocation; prosecution under Banking Regulation Act',
    actionIfNonCompliant: [
      'Ensure all disbursements to borrower bank account only (no third-party)',
      'Provide Key Fact Statement (KFS) with APR before disbursal',
      'No automatic credit limit increase without explicit consent',
      'Store all data only in India (data localization)',
      'Implement grievance redressal with escalation to RBI Ombudsman',
      'Appoint Nodal Officer for regulatory liaison',
      'Annual audit by RBI-approved auditor',
    ],
    actionIfCompliant: 'Digital lending compliant. Stay updated on circular amendments. Maintain customer protection focus.',
  },

  // ==========================================================================
  // FACTORY ACT QUESTIONS (2 questions) - Manufacturing
  // ==========================================================================

  FACTORY_01: {
    questionId: 'FACTORY_01',
    category: 'Factory Compliance',
    requirement: 'Factory License and Occupier/Manager Appointment',
    governmentRef: 'OSH Code 2020 - Section 79 (factory licence) and Section 2(1)(zs) (occupier)',
    officialLink: 'https://shramsuvidha.gov.in',
    deadline: 'Before commencing manufacturing operations',
    penalty: 'Rs.2 lakh to Rs.3 lakh, plus up to Rs.2,000 a day if it continues after conviction (OSH Code s.94)',
    actionIfNonCompliant: [
      'Check whether you are a factory: 20+ workers with power or 40+ without (OSH Code s.2(1)(w)). If your state law set its own number before 21 Nov 2025, that number applies until the state changes it',
      'Obtain factory plan approval from Chief Inspector of Factories',
      'Apply for factory license on state portal/Shram Suvidha',
      'Appoint Occupier (owner/lessee responsible for factory)',
      'Appoint Factory Manager (qualified person for compliance)',
      'Submit Form 2 for Manager appointment',
      'Renew before the date printed on the licence (the term is set by your state). A licence issued under the old law stays valid until it expires (s.119(5))',
    ],
    actionIfCompliant: 'Factory license valid. Track renewal. Update when Occupier/Manager changes.',
  },

  FACTORY_02: {
    questionId: 'FACTORY_02',
    category: 'Factory Compliance',
    requirement: 'Working Hours Compliance (48 hrs/week)',
    governmentRef: 'OSH Code 2020 - Section 25-27',
    officialLink: 'https://labour.gov.in',
    deadline: 'Continuous compliance',
    penalty: 'Up to Rs.1 Lakh fine per violation; prosecution for willful default',
    actionIfNonCompliant: [
      'Maximum working hours: 48 hours/week, 9 hours/day',
      'Weekly holiday mandatory (cannot work more than 10 consecutive days)',
      'Overtime must be with worker consent',
      'Overtime rate: double the normal wages',
      'Maximum overtime: 50 hours per quarter (125 hours with exemption)',
      'Maintain attendance register with actual hours worked',
      'Night shift for women: permitted with safety measures',
    ],
    actionIfCompliant: 'Working hours compliant. Monitor via biometric/attendance system. Review overtime patterns.',
  },

  // ==========================================================================
  // POLLUTION CONTROL QUESTIONS (2 questions)
  // ==========================================================================

  PCB_01: {
    questionId: 'PCB_01',
    category: 'Pollution Control',
    requirement: 'Consent to Operate (CTO) from State Pollution Control Board',
    governmentRef: 'Water (Prevention & Control of Pollution) Act 1974 | Air Act 1981 | Environment Protection Act 1986',
    officialLink: 'https://parivesh.nic.in',
    deadline: 'Before commencing operations. Since 23 Jan 2026 a CTO stays valid until cancelled (G.S.R. 63(E)); pay the fee again when the period you paid for (5 to 25 years) ends. Your State Board may still be moving to this',
    penalty: 'Operating without Air Act consent: 18 months to 6 years imprisonment and a fine (s.39D). The Water Act penalty depends on your state. The Board can also order closure',
    actionIfNonCompliant: [
      'Identify pollution category based on activity:',
      'White: IT/Software - No CTO needed, only self-declaration',
      'Green: Low pollution - Simplified consent process',
      'Orange: Medium pollution - CTO required with conditions',
      'Red: High pollution - Detailed EIA, CTO with strict conditions',
      'Apply through PARIVESH portal (parivesh.nic.in)',
      'Submit effluent/emission data and control measures',
      'Install required pollution control equipment',
    ],
    actionIfCompliant: 'CTO valid. Note the date your fee period ends and any date printed on the CTO. Submit annual environmental statement.',
  },

  PCB_02: {
    questionId: 'PCB_02',
    category: 'Pollution Control',
    requirement: 'Environmental Compliance Reports',
    governmentRef: 'Environment Protection Rules 1986 - Rule 14 | E-Waste (Management) Rules, 2022 | Hazardous Waste Rules 2016',
    officialLink: 'https://cpcb.nic.in',
    deadline: 'Monthly (Red), Quarterly (Orange), Annual (Green)',
    penalty: 'Up to Rs.1 Lakh fine; adverse inspection report; CTO cancellation',
    actionIfNonCompliant: [
      'Identify applicable reporting requirements based on category',
      'Install Online Continuous Emission Monitoring System (OCEMS) if required',
      'Submit Annual Environmental Statement by September 30',
      'File Hazardous Waste returns if generating hazardous waste',
      'Report e-waste generated (if >1000 kg/year)',
      'Maintain pollution control equipment records',
      'Conduct periodic stack emission testing',
    ],
    actionIfCompliant: 'Reports filed on time. Maintain documentation for inspections. Consider ISO 14001 certification.',
  },
};

// ==========================================================================
// CATEGORY LABELS FOR PDF DISPLAY
// ==========================================================================

export const STATE_WISE_CATEGORY_LABELS: Record<string, string> = {
  EPF: 'Provident Fund',
  ESI: 'Employees State Insurance',
  GRATUITY: 'Gratuity',
  PT: 'Professional Tax',
  SE: 'Shops & Establishments',
  POSH: 'Prevention of Sexual Harassment',
  MATERNITY: 'Maternity Benefits',
  GST: 'Goods & Services Tax',
  MSME: 'MSME Payment Compliance',
  DPDP: 'Digital Personal Data Protection',
  LC: 'Labour Codes Readiness',
  FSSAI: 'Food Safety (FSSAI)',
  FINTECH: 'Fintech Regulatory',
  FACTORY: 'Factory Compliance',
  PCB: 'Pollution Control',
};

// ==========================================================================
// HELPER FUNCTION TO GET RULE BY QUESTION ID
// ==========================================================================

export function getStateWiseComplianceRule(questionId: string): StateWiseComplianceRule | undefined {
  return STATE_WISE_COMPLIANCE_RULES[questionId];
}

// ==========================================================================
// GET ALL RULES FOR A CATEGORY
// ==========================================================================

export function getRulesByCategory(category: string): StateWiseComplianceRule[] {
  return Object.values(STATE_WISE_COMPLIANCE_RULES).filter(rule => 
    (rule.category ?? '').toLowerCase().includes(category.toLowerCase())
  );
}
