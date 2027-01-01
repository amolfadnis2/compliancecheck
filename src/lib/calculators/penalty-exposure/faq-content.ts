export interface FAQItem {
  question: string
  answer: string
}

export const FAQ_ITEMS: FAQItem[] = [
  {
    question: 'How is PF late payment interest and penalty calculated?',
    answer:
      'Two amounts are added to the PF you owe. Interest is 12% a year, simple interest, for each day after the 15th of the next month (Code on Social Security 2020, Section 127, which replaced Section 7Q of the EPF Act). Damages (earlier Section 14B) are charged under paragraph 23 of the EPF Scheme 2026: 0.25% of the arrears per month if you are less than 2 months late, 0.5% per month from 2 months to less than 4 months, and 1% per month from 4 months. Damages can never be more than the arrears.',
  },
  {
    question: 'What is the penalty for late ESIC payment?',
    answer:
      'Interest is 12% a year, simple interest, for each day of delay. Under the ESI (General) Regulations 2026, damages are 1% of the contribution for each month of delay and can never be more than the contribution. ESIC must give you a notice and a hearing before it charges damages. Contributions that fell due before those regulations used an older scale of 5% to 25% a year.',
  },
  {
    question: 'What does this calculator show?',
    answer:
      'It lists the penalties the law allows for a business of your size and industry, with the section and a link to the official text. It does not predict what you will be fined. The authority decides the actual amount after looking at your case, and if you already comply, none of these penalties apply to you.',
  },
  {
    question: 'Why do you not show one total?',
    answer:
      'Adding up every maximum fine would give a large number that no real business would face, because it assumes you break every law at once. We show each penalty separately so you can check the ones that matter to you.',
  },
  {
    question: 'What is the DPDP Act and when do its penalties start?',
    answer:
      'The Digital Personal Data Protection Act 2023 covers businesses that handle personal data in digital form. Its rules were notified on November 13, 2025. Consent Manager registration opened on November 13, 2026, which only concerns companies that want to act as Consent Managers. The main duties for every other business, such as notice, consent, security safeguards and breach reporting, apply from May 13, 2027. The highest penalty is ₹250 crore, for failing to take reasonable security safeguards.',
  },
  {
    question: 'Do the new Labour Codes apply to my business?',
    answer:
      'Yes. All four Labour Codes have been in force since November 21, 2025. The Code on Wages covers every employer. Some duties in the other three codes start only at a certain size, such as 10 workers for most workplace safety rules, 20 employees for PF and 300 workers for standing orders. States also make their own rules under the codes, so some details depend on your state.',
  },
  {
    question: 'What happens if my company does not have an Internal Committee under POSH?',
    answer:
      'Every workplace with 10 or more workers must have an Internal Committee under the POSH Act 2013. Not having one can lead to a fine of up to ₹50,000 (Section 26). A repeat can lead to double the fine and to your business licence being cancelled.',
  },
  {
    question: 'Does this calculator cover all compliance requirements?',
    answer:
      'No. It covers the Labour Codes (including PF, ESIC and gratuity), POSH, GST return filing, company annual filings, food licensing and the DPDP Act. It does not cover Professional Tax, Shops and Establishments Acts, Labour Welfare Fund, environment rules, income tax or sector regulators such as RBI and SEBI. Our State-Wise Compliance Check covers the state laws.',
  },
]
