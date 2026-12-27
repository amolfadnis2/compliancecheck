// PF, ESI, gratuity and FSSAI penalty wording shared by the paid report rules, so
// one change in the law is one edit here. ASCII only (it is printed by jsPDF).
// Checked 26 Dec 2026 against:
// - EPF Scheme 2026, para 23 (G.S.R. 525(E), 29 Jun 2026): https://egazette.gov.in/WriteReadData/2026/273957.pdf
//   Para 23(2) applies these damages to PF defaults from 14 June 2024.
// - ESI (General) Regulations 2026, regs 19, 21, 22 (21 Nov 2026): https://egazette.gov.in/WriteReadData/2026/278125.pdf
//   They replace the 1950 Regulations except for things done or omitted earlier.
// - Interest of 12% a year: S.O. 2698(E), 29 May 2026: https://www.labour.gov.in/static/uploads/2026/06/730db9e9a2b244dba77b741b37fd842d.pdf
// - FSS Act 2006, s. 63 (as amended from 7 Nov 2023), Health Ministry copy: https://www.mohfw-dohfw.gov.in/static/uploads/2026/10/909196b66389b2a2fdcdbde474952184.pdf
// - Code on Social Security 2020, ss. 133-134 (checked 27 Dec 2026), Gazette copy:
//   https://www.labour.gov.in/static/uploads/2025/07/b0620548445580767b5c0d18c95c26f7.pdf

export const PF_LATE_PENALTY =
  'Interest at 12% a year plus damages, for each month of delay, of 0.25% of the arrears (up to 2 months late), 0.5% (2 to 4 months) or 1% (over 4 months). Damages cannot exceed the arrears'

export const ESI_LATE_PENALTY =
  'Interest at 12% a year plus damages of 1% of the arrears for each month of delay. Damages cannot exceed the arrears'

/** Added to the action steps of the PF and ESI payment rules. */
export const PF_OLD_DUES_STEP =
  'For PF that fell due before 14 June 2024, check the VISHWAS 2026 scheme on the EPFO employer portal: it settles old damages at the current lower rates once interest is paid'
export const ESI_OLD_DUES_STEP =
  'For ESI that fell due before 21 November 2026, ask ESIC which damages rate applies: the 2026 Regulations do not change earlier defaults'

// Code on Wages 2019, s. 54(1)(a)-(d), and wage due dates in s. 17 (checked 27 Dec 2026), Gazette copy:
// https://www.labour.gov.in/static/uploads/2025/06/c328da14bbb15fc4ad571dc33e7a4ab3.pdf
export const WAGES_UNDERPAID_PENALTY =
  'Fine up to Rs.50,000 for paying less than is due (Code on Wages s.54(1)(a)); a repeat within 5 years: imprisonment up to 3 months and/or fine up to Rs.1 lakh'
export const WAGES_OTHER_BREACH_PENALTY =
  'Fine up to Rs.20,000 (Code on Wages s.54(1)(c)); a repeat within 5 years: imprisonment up to 1 month and/or fine up to Rs.40,000'

// OSH Code 2020, ss. 94 and 97(1) (checked 27 Dec 2026), Gazette copy:
// https://www.labour.gov.in/static/uploads/2025/07/e0971b414d2951d58dd958ecec9c8c09.pdf
// Both sections can cover the same breach, so the wording gives both ranges.
export const OSH_BREACH_PENALTY =
  'Penalty under the OSH Code of Rs.50,000 to Rs.1 lakh (s.97) or Rs.2 lakh to Rs.3 lakh (s.94), depending on the section applied'

// Industrial Relations Code 2020, s. 86(3), (10), (13), (14), (20) (checked 27 Dec 2026), Gazette copy:
// https://www.labour.gov.in/static/uploads/2025/07/682a44b5426bff2c1f4943ee1b2fd566.pdf
export const IR_OTHER_BREACH_PENALTY = 'Fine up to Rs.1 lakh (Industrial Relations Code s.86(20))'

/** Not registered, so contributions were not paid either. */
export const SOCIAL_SECURITY_UNREGISTERED_PENALTY =
  'Back contributions with 12% interest a year and monthly damages. Not paying contributions is an offence under the Code on Social Security 2020 (s.133): imprisonment of 1 to 3 years and a Rs.1 lakh fine if the employee share was deducted but not paid, or 2 to 6 months and a Rs.50,000 fine in other cases'

export const GRATUITY_UNPAID_PENALTY =
  'Not paying gratuity: interest from the due date, plus imprisonment up to 1 year and/or fine up to Rs.50,000 (Code on Social Security 2020 s.133(g))'

export const FSSAI_NO_LICENCE_PENALTY = 'Penalty up to Rs.10 lakh for running without a licence (FSS Act s.63)'

export const MATERNITY_PENALTY =
  'Not giving maternity benefit: imprisonment up to 6 months and/or fine up to Rs.50,000 (Code on Social Security 2020 s.133(i))'

/** Creche and gig worker duties: breaches with no penalty of their own. */
export const SOCIAL_SECURITY_BREACH_PENALTY = 'Fine up to Rs.50,000 (Code on Social Security 2020 s.133(m))'
