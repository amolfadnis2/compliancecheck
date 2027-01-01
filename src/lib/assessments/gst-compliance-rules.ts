// GST Compliance Health Check — compliance rules for the paid report.
// Each key MUST equal the question id it describes (gst-compliance-questions.ts);
// tests/unit/report-adapters.test.ts checks the pairing.
//
// Wording rules: IMS is "functionally decisive", not "legally mandatory".
// Interest on wrongly availed and utilised ITC is 18% (Sec 50(3), as amended
// by Finance Act 2022), not 24%. 57th Council recommendations (8 Oct 2026)
// are cited only as "recommended, not notified" until notified (e-invoicing for
// RCM self-invoices and import of services: Notification 04/2026, 1 Jan 2027).
// CGST (Amendment) Act, 2026 (No. 26 of 2026), generally in force 1 April 2027:
// https://egazette.gov.in/WriteReadData/2026/279233.pdf (read 1 Jan 2027).
// State the current rule AND the 1 April 2027 change until that date passes.

import type { ComplianceRule } from '@/types/compliance'

const GST_PORTAL = 'https://www.gst.gov.in'
const CBIC_GST = 'https://cbic-gst.gov.in'

export const GST_COMPLIANCE_RULES: Record<string, ComplianceRule> = {
  // ==========================================================================
  // REGISTRATION & SCHEME
  // ==========================================================================
  reg_1: {
    questionId: 'reg_1',
    category: 'reg',
    requirement: 'Monitor aggregate turnover against the GST registration threshold',
    governmentRef: 'CGST Act 2017, Section 22; Notification 10/2019-Central Tax',
    officialLink: GST_PORTAL,
    deadline: 'Apply within 30 days of crossing the threshold (Section 25(1))',
    penalty: 'Tax on all supplies from the date registration became due, with 18% interest; penalty of 10% of tax or Rs. 10,000, whichever is higher (Section 122)',
    actionIfNonCompliant: [
      'Compute aggregate turnover on an all-India, same-PAN basis, including exempt and inter-state supplies (excluding GST itself)',
      'Compare it every month with your threshold: Rs. 40 lakh goods / Rs. 20 lakh services in most states; Rs. 20 lakh goods in Arunachal Pradesh, Meghalaya, Puducherry, Sikkim, Telangana and Uttarakhand; Rs. 10 lakh in Manipur, Mizoram, Nagaland and Tripura',
      'If you have crossed it, apply for registration in REG-01 on the GST portal within 30 days',
      'Use the free ComplianceCheck GST registration checker to confirm your threshold',
    ],
    actionIfCompliant: 'Keep the monthly turnover check in your compliance calendar.',
  },
  reg_2: {
    questionId: 'reg_2',
    category: 'reg',
    requirement: 'Register where a compulsory-registration trigger applies, whatever the turnover',
    governmentRef: 'CGST Act 2017, Section 24',
    officialLink: GST_PORTAL,
    deadline: 'Before making the first such supply',
    penalty: 'Tax with 18% interest on every supply made while unregistered; penalty under Section 122',
    actionIfNonCompliant: [
      'List your supply channels: inter-state goods sales, marketplace sales, reverse-charge purchases, temporary sales in other states',
      'If any applies, apply for registration in REG-01 (REG-01 as casual taxable person for temporary business) before supplying',
      'Note: inter-state supply of services up to the threshold is exempt from compulsory registration (Notification 10/2017-Integrated Tax)',
    ],
    actionIfCompliant: 'Re-check whenever you add a sales channel or start selling in a new state.',
  },
  reg_3: {
    questionId: 'reg_3',
    category: 'reg',
    requirement: 'Hold a separate GSTIN in every state or UT with a place of business',
    governmentRef: 'CGST Act 2017, Section 25(1) and (2); CGST Rules, Rule 11',
    officialLink: GST_PORTAL,
    deadline: 'Within 30 days of starting business in the new state',
    penalty: 'Supplies from an unregistered state are taxable with interest; ITC of that branch is lost',
    actionIfNonCompliant: [
      'Map every office, warehouse, branch and godown to its state',
      'Apply for a GSTIN in each state where you supply from (REG-01)',
      'Add additional places of business within the same state through a REG-14 amendment',
      'Set up inter-branch invoicing between GSTINs (distinct persons, Section 25(4))',
    ],
    actionIfCompliant: 'Add every new location to the right GSTIN before operations start.',
  },
  reg_4: {
    questionId: 'reg_4',
    category: 'reg',
    requirement: 'Keep registration details on the GST portal up to date',
    governmentRef: 'CGST Rules, Rule 19 (REG-14 amendment)',
    officialLink: GST_PORTAL,
    deadline: 'Within 15 days of the change',
    penalty: 'General penalty up to Rs. 25,000 (Section 125; Rs. 10,000 from 1 April 2027); registration can be suspended after a failed physical verification',
    actionIfNonCompliant: [
      'Log in to the GST portal and review Services > Registration > Amendment of Registration',
      'Update core fields (address, additional places of business, partners/directors) through REG-14',
      'Update non-core fields (bank account, contact details, authorised signatory) directly',
      'Keep the principal place of business signage showing the GSTIN (Rule 18)',
    ],
    actionIfCompliant: 'Review registration details once a year and after every office move.',
  },
  reg_5: {
    questionId: 'reg_5',
    category: 'reg',
    requirement: 'Re-check composition scheme eligibility every year',
    governmentRef: 'CGST Act 2017, Section 10; CGST Rules, Rules 3-6; Notification 14/2019-Central Tax',
    officialLink: GST_PORTAL,
    deadline: 'File CMP-04 within 7 days of ceasing to be eligible',
    penalty: 'Tax at normal rates with interest for the ineligible period; penalty equal to the tax (Section 10(5))',
    actionIfNonCompliant: [
      'Check turnover against the limit: Rs. 1.5 crore (Rs. 75 lakh in Arunachal Pradesh, Manipur, Meghalaya, Mizoram, Nagaland, Sikkim, Tripura, Uttarakhand); Rs. 50 lakh for the services scheme',
      'Confirm you make no inter-state outward supplies of goods and no supplies through TCS-collecting e-commerce operators',
      'If ineligible, file CMP-04 and switch to regular invoicing and returns',
      'Opt in or out for a new year through CMP-02 before 31 March',
    ],
    actionIfCompliant: 'Repeat the eligibility check before every financial year.',
  },

  // ==========================================================================
  // INVOICING, E-INVOICE & E-WAY BILL
  // ==========================================================================
  inv_1: {
    questionId: 'inv_1',
    category: 'inv',
    requirement: 'Issue invoices with every mandatory particular',
    governmentRef: 'CGST Act 2017, Section 31; CGST Rules, Rules 46 and 49',
    officialLink: CBIC_GST,
    deadline: 'At the time of supply (services: within 30 days)',
    penalty: 'General penalty up to Rs. 25,000 (Section 125; Rs. 10,000 from 1 April 2027); buyer\'s ITC can be denied for defective invoices',
    actionIfNonCompliant: [
      'Update your invoice template: name, address and GSTIN of supplier and recipient, consecutive serial number (max 16 characters, unique per FY), date, HSN/SAC, description, quantity, taxable value, rate and amount of CGST/SGST/IGST, place of supply, reverse-charge flag, signature',
      'Composition dealers: issue a bill of supply with "composition taxable person, not eligible to collect tax on supplies"',
      'Report the HSN-wise summary in GSTR-1 Table 12 with the number of digits your turnover requires',
    ],
    actionIfCompliant: 'Re-check the template whenever your billing software is upgraded.',
  },
  inv_2: {
    questionId: 'inv_2',
    category: 'inv',
    requirement: 'Apply the correct GST 2.0 rate to every HSN/SAC',
    governmentRef: 'Notifications 9/2025 and 10/2025-Central Tax (Rate), effective 22 Sept 2025, as amended',
    officialLink: 'https://cbic-gst.gov.in/gst-goods-services-rates.html',
    deadline: 'From the effective date of each rate notification',
    penalty: 'Short-paid tax with 18% interest (Section 50) and penalty under Section 74A',
    actionIfNonCompliant: [
      'Export your item master with HSN/SAC and current rates',
      'Check each line against the current rate schedule on the CBIC site (most items now at 5%, 18% or 40%)',
      'Correct the rates in your billing software and note the effective date',
      'Work out any short payment since the change and pay it with interest through DRC-03',
      'Track rate notifications after each GST Council meeting (e.g. the 57th Council changes in force from 1 Nov 2026)',
    ],
    actionIfCompliant: 'Review the rate master after every GST Council meeting.',
  },
  inv_3: {
    questionId: 'inv_3',
    category: 'inv',
    requirement: 'Generate an IRN (e-invoice) for every B2B invoice, credit note and debit note',
    governmentRef: 'CGST Rules, Rule 48(4); Notification 10/2023-Central Tax (AATO above Rs. 5 crore); Notification 04/2026-Central Tax (from 1 January 2027)',
    officialLink: 'https://einvoice1.gst.gov.in',
    deadline: 'Before issuing the invoice',
    penalty: 'Invoice without IRN is not a valid invoice (Rule 48(5)); penalty under Section 122 and the buyer\'s ITC is denied',
    actionIfNonCompliant: [
      'Confirm applicability: e-invoicing applies if aggregate turnover exceeded Rs. 5 crore in any FY from 2017-18',
      'Register on the e-invoice portal (einvoice1.gst.gov.in) and enable API or offline-tool access',
      'Integrate your ERP / billing software or use the IRP\'s free tools to generate IRN and QR codes',
      'Print the signed QR code on every B2B invoice',
      'From 1 January 2027, also generate an IRN for self-invoices on reverse-charge purchases from unregistered suppliers and for import of services',
    ],
    actionIfCompliant: 'From 1 January 2027, extend IRN generation to self-invoices on reverse-charge purchases from unregistered suppliers and to import of services (Notification 04/2026-Central Tax).',
  },
  inv_4: {
    questionId: 'inv_4',
    category: 'inv',
    requirement: 'Report invoices to the IRP within 30 days of the invoice date',
    governmentRef: 'CGST Rules, Rule 48(4); GSTN advisory dated 5 Nov 2024 (AATO Rs. 10 crore and above, from 1 April 2025)',
    officialLink: 'https://einvoice1.gst.gov.in',
    deadline: '30 days from the document date',
    penalty: 'The IRP rejects late documents, so the invoice cannot be validly issued and the buyer loses ITC',
    actionIfNonCompliant: [
      'Generate the IRN at the time of invoicing, not in a month-end batch',
      'Add an ERP check that blocks documents older than 25 days from being held back',
      'For a rejected document, issue a fresh invoice with a current date and handle the tax-period impact with your CA',
    ],
    actionIfCompliant: 'Keep same-day IRN generation as standard practice.',
  },
  inv_5: {
    questionId: 'inv_5',
    category: 'inv',
    requirement: 'Generate e-way bills before moving goods above the threshold',
    governmentRef: 'CGST Rules, Rule 138; CGST Act 2017, Section 129',
    officialLink: 'https://ewaybillgst.gov.in',
    deadline: 'Before the movement of goods starts',
    penalty: 'Detention of goods and vehicle; penalty of 200% of tax payable (Section 129(1))',
    actionIfNonCompliant: [
      'Generate an e-way bill for every inter-state consignment above Rs. 50,000 (including tax)',
      'Check your state\'s intra-state limit (it varies; e.g. West Bengal moved to Rs. 50,000 from 1 June 2026)',
      'Update Part-B (vehicle details) before dispatch and extend validity before expiry',
      'Note the 180-day document-age limit and 360-day extension cap in force since 1 Jan 2025',
    ],
    actionIfCompliant: 'Reconcile e-way bills with GSTR-1 every month.',
  },
  inv_6: {
    questionId: 'inv_6',
    category: 'inv',
    requirement: 'Issue credit and debit notes correctly and report them within the time limit',
    governmentRef: 'CGST Act 2017, Section 34',
    officialLink: CBIC_GST,
    deadline: 'Credit notes: by 30 November after the end of the financial year, or the annual return date if earlier',
    penalty: 'Late credit notes cannot reduce output tax; under-declared debit notes are short-paid tax with interest',
    actionIfNonCompliant: [
      'Issue a credit note for every price reduction, return or deficiency (linked to the original invoice)',
      'Issue a debit note for every upward revision',
      'Report both in GSTR-1 (and generate IRNs where e-invoicing applies)',
      'For post-sale discounts, confirm the recipient reverses the related ITC (Section 15(3)(b))',
    ],
    actionIfCompliant: 'Close all credit notes for a year before its 30 November cut-off.',
  },

  // ==========================================================================
  // INPUT TAX CREDIT & IMS
  // ==========================================================================
  itc_1: {
    questionId: 'itc_1',
    category: 'itc',
    requirement: 'Reconcile the purchase register with GSTR-2B every month before filing GSTR-3B',
    governmentRef: 'CGST Act 2017, Section 16(2)(aa); CGST Rules, Rule 36(4)',
    officialLink: GST_PORTAL,
    deadline: 'Monthly, after GSTR-2B is generated (14th) and before the GSTR-3B due date',
    penalty: 'Excess ITC is recovered with 18% interest (Section 50(3)) and penalty under Section 73 / 74, or 74A (FY 2024-25 onwards)',
    actionIfNonCompliant: [
      'Download GSTR-2B each month from the portal',
      'Match it invoice by invoice with your purchase register (GSTIN, invoice number, date, taxable value, tax)',
      'Claim ITC only for invoices in GSTR-2B; carry the rest forward and follow up with suppliers',
      'Keep the reconciliation workpaper for each month',
    ],
    actionIfCompliant: 'Keep the reconciliation as a monthly pre-filing checklist step.',
  },
  itc_2: {
    questionId: 'itc_2',
    category: 'itc',
    requirement: 'Act on supplier invoices in the Invoice Management System (IMS) before GSTR-2B is generated',
    governmentRef: 'CGST Rules, Rule 60 (GSTR-2B); GSTN IMS advisories (live since October 2024)',
    officialLink: GST_PORTAL,
    deadline: 'Before GSTR-2B generation each month',
    penalty: 'Invoices left without action are deemed accepted; ITC on wrong invoices must later be reversed with interest',
    actionIfNonCompliant: [
      'Review the IMS dashboard every week during the month',
      'Accept correct invoices, reject wrong or duplicate ones, keep disputed ones pending',
      'Use the GSTN IMS Offline Tool (April 2026) for high volumes',
      'Note: GSTN calls IMS optional, but because IMS actions decide what reaches GSTR-2B it is functionally decisive for your ITC',
    ],
    actionIfCompliant: 'Track pending credit notes in IMS; the 57th Council recommended a time limit on keeping them pending (not yet notified).',
  },
  itc_3: {
    questionId: 'itc_3',
    category: 'itc',
    requirement: 'Keep GSTR-3B ITC within GSTR-2B to avoid DRC-01C',
    governmentRef: 'CGST Rules, Rule 88D and Rule 59(6)(e)',
    officialLink: GST_PORTAL,
    deadline: 'Reply to any DRC-01C within 7 days',
    penalty: 'Unexplained excess must be paid with interest through DRC-03, and GSTR-1 filing is blocked until you reply',
    actionIfNonCompliant: [
      'Compare 3B Table 4 ITC with GSTR-2B before every filing',
      'Investigate any excess above Rs. 1 lakh or 20% (whichever is lower)',
      'If an intimation is received, reply in DRC-01C Part B with reasons, or pay the excess with interest',
    ],
    actionIfCompliant: 'Keep the 3B vs 2B check as a hard pre-filing gate.',
  },
  itc_4: {
    questionId: 'itc_4',
    category: 'itc',
    requirement: 'Reverse ITC when suppliers are not paid within 180 days',
    governmentRef: 'CGST Act 2017, Section 16(2) second proviso; CGST Rules, Rule 37',
    officialLink: CBIC_GST,
    deadline: 'In the GSTR-3B for the period in which the 180 days end',
    penalty: 'ITC recovered with 18% interest',
    actionIfNonCompliant: [
      'Run an ageing report of unpaid supplier invoices every month',
      'Reverse the ITC (Table 4(B)(2) of GSTR-3B) for invoices unpaid beyond 180 days',
      'Re-claim the ITC when payment is made',
    ],
    actionIfCompliant: 'Include the 180-day check in month-end payables review.',
  },
  itc_5: {
    questionId: 'itc_5',
    category: 'itc',
    requirement: 'Reverse blocked credits and the exempt-supply share of common credit',
    governmentRef: 'CGST Act 2017, Section 17(2) and 17(5) (Section 17(5) amended from 1 April 2027 by Act 26 of 2026); CGST Rules, Rules 42 and 43',
    officialLink: CBIC_GST,
    deadline: 'Monthly, with annual true-up by the September return of the following year',
    penalty: 'Wrongly availed and utilised ITC recovered with 18% interest (Section 50(3)) plus penalty',
    actionIfNonCompliant: [
      'Tag blocked-credit expenses in your books (motor vehicles, food and beverages, club memberships, works contracts for immovable property, personal use)',
      'Exclude them from ITC claims',
      'If you make exempt supplies, compute the Rule 42/43 reversal monthly and true it up annually',
      'From 1 April 2027, outdoor catering, life and health insurance and free samples come off the blocked list (CGST (Amendment) Act, 2026, Section 5). Do not claim them before that date, and check that your State has amended its own GST Act for the SGST part',
    ],
    actionIfCompliant: 'Review the blocked-credit tagging when new expense heads are added.',
  },
  itc_6: {
    questionId: 'itc_6',
    category: 'itc',
    requirement: 'Verify suppliers\' GSTIN status and filing record',
    governmentRef: 'CGST Act 2017, Section 16(2)(c) (tax must be paid by the supplier)',
    officialLink: 'https://services.gst.gov.in/services/searchtp',
    deadline: 'At onboarding and before large payments',
    penalty: 'ITC denied when the supplier has not filed or paid; recovered with interest',
    actionIfNonCompliant: [
      'Search each supplier\'s GSTIN on the portal (Search Taxpayer) for status and return-filing history',
      'Hold payment of the GST portion for suppliers with filing gaps until their returns are filed',
      'Add a GST-compliance clause and indemnity to supplier contracts',
    ],
    actionIfCompliant: 'Re-check key suppliers every quarter.',
  },

  // ==========================================================================
  // REVERSE CHARGE
  // ==========================================================================
  rcm_1: {
    questionId: 'rcm_1',
    category: 'rcm',
    requirement: 'Identify all reverse-charge purchases and pay the tax in cash',
    governmentRef: 'CGST Act 2017, Section 9(3) and 9(4); IGST Act 2017, Section 5(3); Notification 13/2017-Central Tax (Rate)',
    officialLink: CBIC_GST,
    deadline: 'In the GSTR-3B for the month of the purchase',
    penalty: 'Unpaid RCM tax with 18% interest and penalty; RCM tax cannot be set off against ITC',
    actionIfNonCompliant: [
      'List RCM categories you buy: legal services from advocates, GTA, director sitting fees, sponsorship, security services from non-body-corporates, renting of commercial property from unregistered persons, import of services',
      'Map those ledgers in your books to flag RCM automatically',
      'Pay RCM tax in cash through GSTR-3B Table 3.1(d), then claim the ITC in Table 4(A)(3)',
      'Pay any past RCM shortfall with interest through DRC-03',
    ],
    actionIfCompliant: 'Review the RCM notification list after each GST Council meeting.',
  },
  rcm_2: {
    questionId: 'rcm_2',
    category: 'rcm',
    requirement: 'Raise self-invoices and payment vouchers for RCM purchases',
    governmentRef: 'CGST Act 2017, Section 31(3)(f) and (g); CGST Rules, Rule 47A; Notification 04/2026-Central Tax (e-invoice from 1 January 2027)',
    officialLink: CBIC_GST,
    deadline: 'Within 30 days of receiving the supply',
    penalty: 'ITC on RCM tax at risk; general penalty up to Rs. 25,000 (Section 125; Rs. 10,000 from 1 April 2027)',
    actionIfNonCompliant: [
      'Create a separate self-invoice series for RCM purchases from unregistered suppliers',
      'Issue a payment voucher when paying the supplier',
      'From 1 January 2027, generate an IRN for these self-invoices and for import of services if your aggregate turnover exceeded Rs. 5 crore in any FY from 2017-18',
      'Keep these with the supplier\'s bill for audit',
    ],
    actionIfCompliant: 'Check the self-invoice series for gaps each month. From 1 January 2027 these self-invoices, and import of services, need an IRN if your turnover exceeded Rs. 5 crore in any FY from 2017-18.',
  },

  // ==========================================================================
  // RETURN FILING
  // ==========================================================================
  ret_1: {
    questionId: 'ret_1',
    category: 'ret',
    requirement: 'File GSTR-1 and GSTR-3B by the due date every period',
    governmentRef: 'CGST Act 2017, Sections 16(4), 37, 39 and 47; Notifications 19/2021 and 20/2021-Central Tax',
    officialLink: GST_PORTAL,
    deadline: 'GSTR-1: 11th (monthly) / 13th after quarter (QRMP). GSTR-3B: 20th (monthly) / 22nd-24th after quarter (QRMP)',
    penalty: 'Late fee Rs. 50/day (Rs. 20/day nil), capped at Rs. 2,000 / 5,000 / 10,000 by turnover, per return; 18% interest on late tax',
    actionIfNonCompliant: [
      'File every pending return now, oldest first',
      'Before filing, check input tax credit: the Section 16(4) time limit for 2025-26 and earlier years ended on 30 November 2026, so a pending GSTR-3B for those years generally means paying the full output tax without that credit. Budget for it and confirm the position with your CA',
      'Set reminders five days before each due date and assign a named owner',
      'Use the free ComplianceCheck GST late fee calculator to size the exposure',
      'From 1 April 2027, no CGST late fee is payable on a GSTR-3B filed by the last day of the month in which it is due, if turnover in the preceding financial year was up to Rs. 5 crore (Section 47(1) proviso). It does not cover GSTR-1 or interest, and the SGST half needs a matching State amendment',
    ],
    actionIfCompliant: 'Keep the filing calendar and owner in place.',
  },
  ret_2: {
    questionId: 'ret_2',
    category: 'ret',
    requirement: 'Pay 18% interest on GST paid late',
    governmentRef: 'CGST Act 2017, Section 50(1); CGST Rules, Rule 88B',
    officialLink: GST_PORTAL,
    deadline: 'With the late payment',
    penalty: 'Interest is recovered through a demand under Section 73 (74A from FY 2024-25) / 75(12), with penalty',
    actionIfNonCompliant: [
      'List every period where tax was paid after the due date',
      'Compute 18% p.a. interest on the cash (net of ITC) liability for the days of delay',
      'Pay it through DRC-03 under "interest" and keep the computation',
    ],
    actionIfCompliant: 'Check the portal\'s system-computed interest against your own working each month.',
  },
  ret_3: {
    questionId: 'ret_3',
    category: 'ret',
    requirement: 'Reconcile GSTR-1 with GSTR-3B monthly and correct errors via GSTR-1A',
    governmentRef: 'CGST Rules, Rules 59(4A) (GSTR-1A) and 88C; GSTN advisory of 7 June 2025 (3B Table 3.1 locked from July 2025)',
    officialLink: GST_PORTAL,
    deadline: 'GSTR-1A before filing GSTR-3B; reply to DRC-01B within 7 days',
    penalty: 'Shortfall recovered with interest; GSTR-1 for the next period blocked until DRC-01B is answered',
    actionIfNonCompliant: [
      'Check that GSTR-1 is complete and correct before it auto-populates GSTR-3B',
      'Correct any error in GSTR-1A for the same period, because 3B outward liability can no longer be edited',
      'Reconcile GSTR-1, 3B and books every month and answer any DRC-01B intimation',
    ],
    actionIfCompliant: 'Watch for the new GSTR-3B correction mechanism the 57th Council recommended (possibly from April 2027).',
  },
  ret_4: {
    questionId: 'ret_4',
    category: 'ret',
    requirement: 'File all past returns before the filing window closes',
    governmentRef: 'CGST Act 2017, Sections 37, 39, 44 and 52 (three-year filing limit, Finance Act 2023); CGST (Amendment) Act, 2026 (No. 26 of 2026), Sections 9 and 10 (shorter limit under Sections 37 and 39 from 1 April 2027); Section 16(4) (ITC time limit)',
    officialLink: GST_PORTAL,
    deadline: 'GSTR-1, GSTR-3B and GSTR-4 for periods up to March 2026: by 31 March 2027, or three years from the due date if that is earlier. From 1 April 2027: by 30 November after the financial year, or the annual return if earlier. GSTR-9: three years from the due date',
    penalty: 'Return can never be filed; liabilities are then raised by best-judgement assessment (Section 62) with interest and penalty',
    actionIfNonCompliant: [
      'Download your return-filing status for all periods from the portal',
      'File every pending return now, starting with those closest to three years old',
      'Treat 31 March 2027 as the last day for GSTR-1, GSTR-3B and GSTR-4 for periods up to March 2026. On our reading, from 1 April 2027 these can no longer be filed, because their new limit (30 November 2026) has passed and the amending Act has no grace period',
      'Before filing, check input tax credit: the Section 16(4) time limit for 2025-26 and earlier years ended on 30 November 2026, so a pending GSTR-3B for those years generally means paying the full output tax without that credit. Budget for it and confirm the position with your CA',
      'For time-barred periods, consult your CA on paying tax through DRC-03 and responding to assessment',
    ],
    actionIfCompliant: 'Check filing status once a quarter. From 1 April 2027 the limit for GSTR-1, GSTR-3B and GSTR-4 is 30 November after the financial year, or the annual return if earlier.',
  },
  ret_5: {
    questionId: 'ret_5',
    category: 'ret',
    requirement: 'Reconcile e-commerce operator TCS with your own sales',
    governmentRef: 'CGST Act 2017, Section 52',
    officialLink: GST_PORTAL,
    deadline: 'Monthly, after operators file GSTR-8',
    penalty: 'Mismatches lead to scrutiny notices and demands with interest',
    actionIfNonCompliant: [
      'Download the TCS credit (GSTR-2X / TCS and TDS credit received) each month',
      'Match operator-reported sales with your GSTR-1, by GSTIN and by month',
      'Accept the TCS credit into your cash ledger and take up differences with the operator',
    ],
    actionIfCompliant: 'Keep a marketplace-wise sales reconciliation.',
  },
  ret_6: {
    questionId: 'ret_6',
    category: 'ret',
    requirement: 'File CMP-08 quarterly and GSTR-4 annually on time',
    governmentRef: 'CGST Rules, Rule 62; Notification 21/2021-Central Tax (GSTR-4 late fee)',
    officialLink: GST_PORTAL,
    deadline: 'CMP-08: 18th after each quarter. GSTR-4: 30 June after the financial year',
    penalty: 'GSTR-4 late fee Rs. 50/day capped at Rs. 2,000 (Rs. 500 if nil); 18% interest on late CMP-08 tax',
    actionIfNonCompliant: [
      'File any pending CMP-08 statements and pay the tax with interest',
      'File any pending GSTR-4',
      'Diary the 18th of July, October, January and April, and 30 June',
    ],
    actionIfCompliant: 'Keep the quarterly calendar.',
  },

  // ==========================================================================
  // ANNUAL RETURN
  // ==========================================================================
  ann_1: {
    questionId: 'ann_1',
    category: 'ann',
    requirement: 'File GSTR-9 annual return by 31 December',
    governmentRef: 'CGST Act 2017, Section 44; CGST Rules, Rule 80; Notification 15/2025-Central Tax (optional up to Rs. 2 crore)',
    officialLink: GST_PORTAL,
    deadline: '31 December after the financial year',
    penalty: 'Late fee per day capped at 0.04% of state turnover (up to Rs. 20 crore) or 0.5% (above Rs. 20 crore), Notification 07/2023-Central Tax',
    actionIfNonCompliant: [
      'Reconcile the year\'s GSTR-1, 3B and books (see the next question)',
      'Prepare GSTR-9 in the revised format (granular ITC reporting, Notification 13/2025-Central Tax)',
      'File any pending GSTR-9 now; it becomes time-barred three years after its due date',
    ],
    actionIfCompliant: 'Start the annual reconciliation in October, not December.',
  },
  ann_2: {
    questionId: 'ann_2',
    category: 'ann',
    requirement: 'File GSTR-9C reconciliation statement with GSTR-9',
    governmentRef: 'CGST Rules, Rule 80(3)',
    officialLink: GST_PORTAL,
    deadline: 'With GSTR-9, by 31 December',
    penalty: 'Late fee as for GSTR-9; general penalty (Section 125)',
    actionIfNonCompliant: [
      'Reconcile audited financial statements with GSTR-9 (turnover, tax, ITC)',
      'Self-certify GSTR-9C and file it with GSTR-9',
      'Pay any additional liability found through DRC-03',
    ],
    actionIfCompliant: 'Align the statutory audit timetable with the 9C due date.',
  },
  ann_3: {
    questionId: 'ann_3',
    category: 'ann',
    requirement: 'Reconcile books with GSTR-1, 3B and 2B before the annual return',
    governmentRef: 'CGST Act 2017, Sections 44, 73(5) and 74A(8) (FY 2024-25 onwards)',
    officialLink: GST_PORTAL,
    deadline: 'Before filing GSTR-9',
    penalty: 'Differences found by the department lead to demand with interest and penalty',
    actionIfNonCompliant: [
      'Reconcile turnover in books vs GSTR-1 vs GSTR-3B for the year',
      'Reconcile ITC in books vs GSTR-2B vs GSTR-3B',
      'Pay any shortfall voluntarily with interest through DRC-03 before a notice is issued',
    ],
    actionIfCompliant: 'Keep quarterly reconciliations so the year-end one is quick.',
  },

  // ==========================================================================
  // RECORDS & NOTICES
  // ==========================================================================
  rec_1: {
    questionId: 'rec_1',
    category: 'rec',
    requirement: 'Keep GST records for at least 72 months',
    governmentRef: 'CGST Act 2017, Sections 35 and 36; CGST Rules, Rule 56',
    officialLink: CBIC_GST,
    deadline: '72 months from the due date of the annual return for the year',
    penalty: 'Unaccounted goods are presumed supplied (Section 35(6)); penalty up to Rs. 25,000 (Rs. 10,000 from 1 April 2027) or Rs. 10,000, depending on the default',
    actionIfNonCompliant: [
      'Keep invoices, bills of supply, credit/debit notes, e-way bills, ITC workings, stock records and books for 72 months',
      'Store electronic records with a backup and an audit trail',
      'Keep records at the principal place of business (and each additional place for its own records)',
    ],
    actionIfCompliant: 'Review the retention policy yearly.',
  },
  rec_2: {
    questionId: 'rec_2',
    category: 'rec',
    requirement: 'Check the GST portal for notices every week',
    governmentRef: 'CGST Act 2017, Section 169 (service by making notices available on the portal)',
    officialLink: GST_PORTAL,
    deadline: 'Weekly',
    penalty: 'Ex-parte orders when notices are not answered, with tax, interest and penalty',
    actionIfNonCompliant: [
      'Assign one person to check User Services > View Notices and Orders, and the Additional Notices tab, every week',
      'Make sure the registered email and mobile on the portal are monitored',
      'Forward any notice to your CA the same day with the reply due date',
    ],
    actionIfCompliant: 'Keep a notice register with reply due dates.',
  },
  rec_3: {
    questionId: 'rec_3',
    category: 'rec',
    requirement: 'Answer DRC-01B / DRC-01C intimations and ASMT-10 notices within time',
    governmentRef: 'CGST Rules, Rules 88C, 88D and 99; CGST Act 2017, Section 61',
    officialLink: GST_PORTAL,
    deadline: '7 days for DRC-01B / 01C; 30 days for ASMT-10 (or as stated)',
    penalty: 'GSTR-1 blocked; proceedings under Section 73 / 74, or 74A (FY 2024-25 onwards), with interest and penalty',
    actionIfNonCompliant: [
      'List every open intimation or notice from the portal',
      'Reply with reconciliations and reasons, or pay the difference through DRC-03',
      'Keep acknowledgements of every reply',
    ],
    actionIfCompliant: 'Track every reply until the proceeding is closed.',
  },
  rec_4: {
    questionId: 'rec_4',
    category: 'rec',
    requirement: 'Name one owner for GST compliance and run a monthly calendar',
    governmentRef: 'CGST Act 2017, Sections 37, 39 and 44 (filing obligations)',
    officialLink: GST_PORTAL,
    deadline: 'Ongoing',
    penalty: 'Late fees, interest and notices from missed due dates',
    actionIfNonCompliant: [
      'Name the person accountable for GST (in-house or your CA) and their backup',
      'Build a calendar: GSTR-1 (11th/13th), IMS and 2B review (14th), GSTR-3B (20th/22nd/24th), CMP-08 (18th), GSTR-9 (31 Dec)',
      'Share a monthly checklist sign-off between the accountant and management',
    ],
    actionIfCompliant: 'Review the calendar after every GST Council meeting.',
  },
}
