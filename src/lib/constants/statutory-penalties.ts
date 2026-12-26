// PF, ESI, gratuity and FSSAI penalty wording shared by the paid report rules, so
// one change in the law is one edit here. ASCII only (it is printed by jsPDF).
// Checked 26 Dec 2026 against:
// - EPF Scheme 2026, para 23 (G.S.R. 525(E), 29 Jun 2026): https://egazette.gov.in/WriteReadData/2026/273957.pdf
//   Para 23(2) applies these damages to PF defaults from 14 June 2024.
// - ESI (General) Regulations 2026, regs 19, 21, 22 (21 Nov 2026): https://egazette.gov.in/WriteReadData/2026/278125.pdf
//   They replace the 1950 Regulations except for things done or omitted earlier.
// - Interest of 12% a year: S.O. 2698(E), 29 May 2026: https://www.labour.gov.in/static/uploads/2026/06/730db9e9a2b244dba77b741b37fd842d.pdf
// - FSS Act 2006, s. 63 (as amended from 7 Nov 2023), Health Ministry copy: https://www.mohfw-dohfw.gov.in/static/uploads/2026/10/909196b66389b2a2fdcdbde474952184.pdf
// The fine and jail amounts in Code on Social Security ss. 133-134 are left out on
// purpose: they could not be read in an official copy. Add them once confirmed.

export const PF_LATE_PENALTY =
  'Interest at 12% a year plus damages, for each month of delay, of 0.25% of the arrears (up to 2 months late), 0.5% (2 to 4 months) or 1% (over 4 months). Damages cannot exceed the arrears'

export const ESI_LATE_PENALTY =
  'Interest at 12% a year plus damages of 1% of the arrears for each month of delay. Damages cannot exceed the arrears'

/** Added to the action steps of the PF and ESI payment rules. */
export const PF_OLD_DUES_STEP =
  'For PF that fell due before 14 June 2024, check the VISHWAS 2026 scheme on the EPFO employer portal: it settles old damages at the current lower rates once interest is paid'
export const ESI_OLD_DUES_STEP =
  'For ESI that fell due before 21 November 2026, ask ESIC which damages rate applies: the 2026 Regulations do not change earlier defaults'

/** Not registered, so contributions were not paid either. */
export const SOCIAL_SECURITY_UNREGISTERED_PENALTY =
  'Back contributions with 12% interest a year and monthly damages, plus penalties under the Code on Social Security 2020 (s.133)'

export const GRATUITY_UNPAID_PENALTY =
  'Not paying gratuity: interest from the due date, plus penalties under the Code on Social Security 2020 (s.133)'

export const FSSAI_NO_LICENCE_PENALTY = 'Penalty up to Rs.10 lakh for running without a licence (FSS Act s.63)'

/** Maternity, creche and gig worker duties under the Code. */
export const SOCIAL_SECURITY_BREACH_PENALTY = 'Penalties under the Code on Social Security 2020 (s.133)'
