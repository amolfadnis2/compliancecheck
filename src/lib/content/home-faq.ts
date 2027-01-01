/**
 * Homepage FAQ — single source for the visible FAQ section and the FAQPage
 * JSON-LD emitted by src/app/page.tsx.
 */

import { formatPrice } from '@/lib/constants/india'
import { lowestReportPriceINR } from '@/lib/content/why-us'

export const HOME_FAQS: { question: string; answer: string }[] = [
  {
    question: 'Who is this for?',
    answer: 'Startup founders, HR managers, and compliance professionals managing Indian businesses with 10-500 employees.'
  },
  {
    question: 'What do I get for free?',
    answer: 'Every assessment gives you a free compliance summary when you finish: your overall score, a breakdown by category, and your top compliance gaps. No account, no payment: we ask where to send your report, then show the summary.'
  },
  {
    question: 'What do I get when I pay?',
    answer: 'The full report includes every gap, the law behind each legal gap, a prioritised action plan your team can act on immediately, and a branded PDF you can download or receive by email. One payment — no subscription, no renewal. Prices start at ' + formatPrice(lowestReportPriceINR()) + '.'
  },
  {
    question: 'Is this a subscription?',
    answer: 'No. Pay only when you need an assessment. No recurring charges, no lock-in contracts. Each report is a one-time purchase. Prices are shown on every assessment card before you start.'
  },
  {
    question: 'How accurate are the assessments?',
    answer: 'Our questions are based on the actual government acts and rules. The full report names the law behind each legal gap, so you or your CA can check it.'
  }
]
