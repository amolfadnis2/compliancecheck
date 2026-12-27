/**
 * Statutory Health Compliance Rules for PDF Report Generation
 * EPF, ESI, Professional Tax, Gratuity & Statutory Bonus
 *
 * Previously declared inline in src/components/results/download-buttons.tsx;
 * extracted here so every assessment keeps its rules in a dedicated file.
 */

import type { ComplianceRule } from '@/types/compliance';
import { LABOUR_CODE_TEXT } from '@/lib/constants/official-links';
import { ESI_LATE_PENALTY, ESI_OLD_DUES_STEP, GRATUITY_UNPAID_PENALTY, PF_LATE_PENALTY, PF_OLD_DUES_STEP, SOCIAL_SECURITY_UNREGISTERED_PENALTY } from '@/lib/constants/statutory-penalties';

export const STATUTORY_HEALTH_COMPLIANCE_RULES: Record<string, ComplianceRule> = {
  // PF Rules
  pf_1: {
    questionId: 'pf_1',
    category: 'Provident Fund',
    requirement: 'EPFO Registration',
    governmentRef: 'Code on Social Security, 2020 - Section 3 and First Schedule (20 or more employees) | EPF Scheme, 2026 - Para 1(3)',
    officialLink: 'https://www.epfindia.gov.in',
    deadline: 'Within 1 month of crossing 20 employees threshold',
    penalty: SOCIAL_SECURITY_UNREGISTERED_PENALTY,
    actionIfNonCompliant: [
      'Register immediately on EPFO Unified Portal (unifiedportal-emp.epfindia.gov.in)',
      'Obtain Establishment Code Number',
      'Register all eligible employees (earning up to Rs.25,000/month basic + DA)',
      'Submit Form 5A (Return of Ownership) within 15 days of registration'
    ],
    actionIfCompliant: 'Your EPFO registration is in order. Ensure annual renewal of Digital Signature Certificate (DSC) for continued portal access.',
    applicabilityNote: 'Mandatory for establishments with 20+ employees. Voluntary registration allowed for smaller establishments.'
  },
  pf_2: {
    questionId: 'pf_2',
    category: 'Provident Fund',
    requirement: 'Monthly PF Contribution Deposit',
    governmentRef: 'Code on Social Security, 2020 - Section 16 | EPF Scheme, 2026 - Para 20 (due date) and Para 23 (damages)',
    officialLink: 'https://unifiedportal-emp.epfindia.gov.in',
    deadline: '15th of following month',
    penalty: PF_LATE_PENALTY,
    actionIfNonCompliant: [
      'Calculate arrears with 12% interest immediately',
      PF_OLD_DUES_STEP,
      'File ECR (Electronic Challan cum Return) on Unified Portal',
      'Pay via online challan (EPFO accepts only online payments)',
      'Submit IW-1 form if wage arrears are being paid',
      'Set up auto-reminders for 10th of each month to ensure timely deposit'
    ],
    actionIfCompliant: 'Excellent! Timely PF deposits demonstrate good governance. Continue maintaining deposit records for 6 years.'
  },

  // ESI Rules
  esi_1: {
    questionId: 'esi_1',
    category: 'Employee State Insurance',
    requirement: 'ESIC Registration',
    governmentRef: 'Code on Social Security, 2020 - Section 3 and First Schedule (10 or more employees) | Social Security (Central) Rules, 2026 - Rule 5',
    officialLink: 'https://www.esic.gov.in',
    deadline: 'Within 15 days of becoming applicable (10+ employees)',
    penalty: SOCIAL_SECURITY_UNREGISTERED_PENALTY,
    actionIfNonCompliant: [
      'Register on ESIC Portal (esic.gov.in/employerlogin)',
      'Obtain 17-digit Employer Code',
      'Generate Temporary IDs for all employees',
      'Link employees Aadhaar for permanent IP numbers',
      'Declare wages and pay first contribution within 15 days'
    ],
    actionIfCompliant: 'Your ESIC registration is compliant. Remember to file half-yearly returns (Form 6) by 11th May and 11th November.',
    applicabilityNote: 'Mandatory for 10+ employees in notified areas. Wage ceiling: Rs.21,000/month (Rs.25,000 for PWD).'
  },
  esi_2: {
    questionId: 'esi_2',
    category: 'Employee State Insurance',
    requirement: 'Monthly ESI Contribution Deposit',
    governmentRef: 'Code on Social Security, 2020 - Section 29 | ESI (General) Regulations, 2026 - Reg. 19, 21, 22',
    officialLink: 'https://www.esic.gov.in/contribution',
    deadline: '15th of following month',
    penalty: ESI_LATE_PENALTY,
    actionIfNonCompliant: [
      'Calculate arrears: Employee share (0.75%) + Employer share (3.25%) = 4% of gross wages',
      ESI_OLD_DUES_STEP,
      'Log into ESIC Portal and generate challan',
      'Pay via online banking only (cash/cheque not accepted)',
      'Update monthly contribution details on portal',
      'Automate salary processing to calculate ESI correctly'
    ],
    actionIfCompliant: 'Good compliance! Ensure IP numbers are generated for all new joiners within 10 days of joining.'
  },
  esi_3: {
    questionId: 'esi_3',
    category: 'Employee State Insurance',
    requirement: 'Wage Ceiling Compliance',
    governmentRef: 'Code on Social Security, 2020 - Section 2(26) and 2(89) | S.O. 6339(E), 20 Nov 2026 (Rs.21,000 wage ceiling)',
    officialLink: 'https://www.esic.gov.in',
    deadline: 'Ongoing monitoring',
    penalty: 'Non-coverage leads to denial of benefits and retrospective liability',
    actionIfNonCompliant: [
      'Review salary structure of all employees monthly',
      'Employees crossing Rs.21,000 exit ESI coverage',
      'Provide exit documentation to affected employees',
      'Consider group health insurance for employees above ESI ceiling'
    ],
    actionIfCompliant: 'Correct wage monitoring in place. Continue monthly review of wage brackets during salary revisions.'
  },

  // Professional Tax Rules
  pt_1: {
    questionId: 'pt_1',
    category: 'Professional Tax',
    requirement: 'State Applicability Check',
    governmentRef: 'Article 276 of Constitution of India | State-specific PT Acts',
    officialLink: 'State Commercial Tax Department websites',
    deadline: 'N/A - Depends on state of operation',
    penalty: 'Varies by state: Rs.5 to Rs.5,000 per month of non-compliance',
    actionIfNonCompliant: [
      'Verify if your operating state levies Professional Tax',
      'States WITH PT: Maharashtra, Karnataka, West Bengal, Tamil Nadu, Gujarat, Andhra Pradesh, Telangana, Kerala, Assam, Meghalaya, Odisha, Tripura, Sikkim, Jharkhand, Bihar',
      'States WITHOUT PT: Delhi, Haryana, UP, Rajasthan, Punjab (confirm current status)',
      'If applicable, register within 30 days of starting operations'
    ],
    actionIfCompliant: 'You have correctly identified PT applicability. Proceed with registration if in an applicable state.'
  },
  pt_2: {
    questionId: 'pt_2',
    category: 'Professional Tax',
    requirement: 'PTRC Registration',
    governmentRef: 'Maharashtra State Tax on Professions, Trades, Callings and Employments Act, 1975 - Section 5 | Karnataka Tax on Professions, Trades, Callings and Employments Act, 1976 | Other state PT Acts',
    officialLink: 'State GST/Commercial Tax portal',
    deadline: 'Within 30 days of becoming liable',
    penalty: 'Maharashtra: Rs.5/day delay | Karnataka: Rs.100/month | Other states vary',
    actionIfNonCompliant: [
      'Apply for PTRC (Professional Tax Registration Certificate) on state portal',
      'Maharashtra: mahagst.gov.in | Karnataka: gst.kar.nic.in',
      'Submit required documents: PAN, Aadhaar, Bank details, Rent agreement',
      'Obtain PTEC (Enrollment Certificate) for proprietor/partners/directors separately',
      'Display certificate at business premises'
    ],
    actionIfCompliant: 'PTRC is in order. Renew annually if required by your state (e.g., Maharashtra requires no renewal).'
  },
  pt_3: {
    questionId: 'pt_3',
    category: 'Professional Tax',
    requirement: 'Monthly PT Deduction and Deposit',
    governmentRef: 'State PT Acts - Collection and deposit provisions',
    officialLink: 'State Commercial Tax portal',
    deadline: 'Maharashtra: 30th of following month | Karnataka: 20th | Others vary',
    penalty: 'Interest 1-2% per month + penalties for late filing',
    actionIfNonCompliant: [
      'Review state-specific PT slabs for salary brackets',
      'Configure payroll system to auto-deduct PT from salaries',
      'File monthly/quarterly PT returns as per state rules',
      'Maharashtra: Monthly if PT > Rs.50,000/year, else quarterly',
      'Maintain Form III-B register of employees liable for PT'
    ],
    actionIfCompliant: 'PT compliance maintained. File annual returns (Form IIIB in Maharashtra) by 31st May each year.'
  },

  // Gratuity Rules
  gratuity_1: {
    questionId: 'gratuity_1',
    category: 'Gratuity',
    requirement: 'Gratuity Liability Tracking',
    governmentRef: 'Code on Social Security, 2020 - Section 53 (replaced the Payment of Gratuity Act, 1972 from 21 Nov 2025)',
    officialLink: LABOUR_CODE_TEXT.SOCIAL_SECURITY,
    deadline: 'Continuous tracking; payment within 30 days of becoming due',
    penalty: 'Simple interest from the due date (Code on Social Security s.56(4)), plus penalties under s.133',
    actionIfNonCompliant: [
      'Calculate gratuity liability: (15 x Last drawn salary x Years of service) / 26',
      'Create gratuity register with all employees having 4+ years service',
      'Maximum gratuity ceiling: Rs.20,00,000 (as of 2024)',
      'Include gratuity provision in annual financial statements',
      'Consider actuarial valuation for accurate liability assessment'
    ],
    actionIfCompliant: 'Good practice! Regular liability tracking helps with cash flow planning. Review valuations annually with an actuary for companies with 100+ employees.',
    applicabilityNote: 'Applies to establishments with 10+ employees. Once applicable, continues even if count falls below 10.'
  },
  gratuity_2: {
    questionId: 'gratuity_2',
    category: 'Gratuity',
    requirement: 'Gratuity Funding/Insurance',
    governmentRef: 'Code on Social Security, 2020 - Section 53 (duty to pay) and Section 57 (insurance, from the date notified) | Income-tax Act, 2025 - Section 29(1)(c) (gratuity fund deduction)',
    officialLink: 'https://licindia.in/Products/Group-Insurance/Group-Gratuity',
    deadline: 'Recommended to provision annually',
    penalty: GRATUITY_UNPAID_PENALTY,
    actionIfNonCompliant: [
      'Option 1: LIC Group Gratuity Scheme - Most popular, tax-deductible contributions',
      'Option 2: Private insurer gratuity plans (ICICI, HDFC, SBI Life)',
      'Option 3: Book reserve method - Create internal provision',
      'Consult CFO/CA for tax-optimal funding strategy',
      'Ensure adequate funds available when gratuity becomes payable'
    ],
    actionIfCompliant: 'Excellent financial planning! Review coverage adequacy annually, especially after salary revisions or new hires.'
  },

  // Bonus Rules
  bonus_1: {
    questionId: 'bonus_1',
    category: 'Statutory Bonus',
    requirement: 'Minimum Bonus Payment',
    governmentRef: 'Code on Wages, 2019 - Section 26 (replaced the Payment of Bonus Act, 1965 from 21 Nov 2025)',
    officialLink: LABOUR_CODE_TEXT.WAGES,
    deadline: 'Within 8 months of closing the accounting year',
    penalty: 'Fine up to Rs.50,000 for paying less than is due (Code on Wages s.54(1)(a)); a repeat within 5 years: imprisonment up to 3 months and/or fine up to Rs.1 lakh',
    actionIfNonCompliant: [
      'Identify eligible employees: Worked 30+ days, earning up to Rs.21,000/month (basic + DA)',
      'Calculate minimum bonus: 8.33% of salary or Rs.100, whichever is higher',
      'Calculate allocable surplus and maximum bonus (up to 20%)',
      'Pay bonus by 30th November for March year-end companies',
      'New establishments exempted for first 5 years if incurring losses'
    ],
    actionIfCompliant: 'Compliant with bonus requirements. Document bonus calculation methodology in Form D for inspection purposes.',
    applicabilityNote: 'Applies to establishments with 20+ employees. Employees earning basic + DA > Rs.21,000/month are NOT eligible for statutory bonus (but may receive ex-gratia).'
  },
  bonus_2: {
    questionId: 'bonus_2',
    category: 'Statutory Bonus',
    requirement: 'Bonus Registers and Timely Payment',
    governmentRef: 'Code on Wages, 2019 - Section 39 (time limit) and Section 50 (registers) | Code on Wages (Central) Rules, 2026 - Rule 51',
    officialLink: 'https://labour.gov.in',
    deadline: 'Payment: 30th Nov (March YE) | Registers: Maintain for 8 years',
    penalty: 'Failure to maintain registers: Fine up to Rs.1,000 per instance',
    actionIfNonCompliant: [
      'Maintain Form A: Computation of allocable surplus',
      'Maintain Form B: Set on/set off statement',
      'Maintain Form C: Bonus paid to each employee',
      'Maintain Form D: Annual return (submit to Labour Inspector by 31st Jan)',
      'Issue bonus payment slips to all eligible employees'
    ],
    actionIfCompliant: 'Well-maintained records. Submit annual return (Form D) to local Labour Commissioner by 31st January each year.'
  }
};

// Category keys as stored in `category_scores` (see CATEGORY_INFO in
// statutory-health-questions.ts) -> the labels used on every rule above, so the
// report's category table and its action items name categories the same way.
export const STATUTORY_HEALTH_CATEGORY_LABELS: Record<string, string> = {
  pf: 'Provident Fund',
  esi: 'Employee State Insurance',
  pt: 'Professional Tax',
  gratuity: 'Gratuity',
  bonus: 'Statutory Bonus',
};
