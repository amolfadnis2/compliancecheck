// PF, ESI, gratuity and FSSAI penalty wording shared by the paid report rules, so
// one change in the law is one edit here. ASCII only (it is printed by jsPDF).
// Checked 26 Dec 2026 against:
// - EPF Scheme 2026, para 23 (G.S.R. 525(E), 29 Jun 2026): https://egazette.gov.in/WriteReadData/2026/273957.pdf
//   Para 23(2) applies these damages to PF defaults from 14 June 2024.
// - ESI (General) Regulations 2026, regs 19, 21, 22 (21 Nov 2026): https://egazette.gov.in/WriteReadData/2026/278125.pdf
//   They replace the 1950 Regulations except for things done or omitted earlier.
// - Code on Social Security 2020, ss. 127, 128, 133: LABOUR_CODE_TEXT.SOCIAL_SECURITY
// - FSS Act 2006, s. 63 as amended by the Jan Vishwas Act 2023.

export const PF_LATE_PENALTY =
  'Interest at 12% a year plus damages, for each month of delay, of 0.25% of the arrears (up to 2 months late), 0.5% (2 to 4 months) or 1% (over 4 months). Damages cannot exceed the arrears'

export const ESI_LATE_PENALTY =
  'Interest at 12% a year plus damages of 1% of the arrears for each month of delay. Damages cannot exceed the arrears'

/** Added to the action steps of the PF and ESI payment rules. */
export const PF_OLD_DUES_STEP =
  'For PF that fell due before 14 June 2024, check the VISHWAS 2026 scheme on the EPFO employer portal: it settles old damages at the current lower rates once interest is paid'
export const ESI_OLD_DUES_STEP =
  'For ESI that fell due before 21 November 2026, budget for the earlier damages scale of 5% to 25% a year, depending on the delay'

/** Not registered, so contributions were not paid either. */
export const SOCIAL_SECURITY_UNREGISTERED_PENALTY =
  'Back contributions with 12% interest and damages, plus a fine up to Rs.50,000. Not paying contributions: fine of Rs.50,000 and imprisonment of 2 to 6 months, or Rs.1 lakh and 1 to 3 years if they were deducted from wages (Code on Social Security s.133)'

export const GRATUITY_UNPAID_PENALTY =
  'Not paying gratuity: imprisonment up to 1 year and/or fine up to Rs.50,000 (Code on Social Security s.133(g))'

export const FSSAI_NO_LICENCE_PENALTY = 'Penalty up to Rs.10 lakh for running without a licence (FSS Act s.63)'
