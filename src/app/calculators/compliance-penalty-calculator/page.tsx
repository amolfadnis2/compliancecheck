import type { Metadata } from 'next'
import Link from 'next/link'
import { FAQ_ITEMS } from '@/lib/calculators/penalty-exposure/faq-content'
import { JsonLd } from '@/lib/seo/JsonLd'
import { faqSchema } from '@/lib/seo/schema'
import PenaltyCalculatorClient from './PenaltyCalculatorClient'
import { RelatedGuides } from '@/components/site/CalculatorGuide'
import { PENALTY_CALCULATOR_RELATED_SLUGS } from '@/lib/calculators/guide-content'
import { JAN_VISHWAS_2023, JAN_VISHWAS_FOOD_START, PENALTY_RULES } from '@/lib/calculators/penalty-exposure/rules'
import {
  EPF_SCHEME_2026,
  ESI_REGULATIONS_2026,
  INTEREST_NOTIFICATION,
  LATE_INTEREST_RATE,
  calculateLatePayment,
} from '@/lib/calculators/penalty-exposure/late-payment'
import { formatPrice } from '@/lib/constants/india'
import { LatePaymentCalculator } from './components/LatePaymentCalculator'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

export const metadata: Metadata = {
  title: 'PF & ESIC Late Payment Interest and Penalty Calculator',
  description:
    'Work out PF and ESIC late payment interest and damages (7Q/14B) at the current 2026 rates, and see which other penalties can apply to your business. Free.',
  keywords: [
    'pf penalty calculator',
    'epf late payment interest and penalty calculator',
    'esic late payment penalty calculator',
    'fssai penalty calculator',
    'compliance penalty calculator India 2026',
    'DPDP penalty calculator',
    'Labour Code compliance penalty',
    'EPF ESI penalty calculator',
    'POSH penalty India',
    'GST penalty calculator',
    'Indian SME compliance risk',
    'statutory penalty exposure India',
  ],
  alternates: {
    canonical: '/calculators/compliance-penalty-calculator',
  },
  openGraph: {
    title: 'PF, ESIC and Compliance Penalty Calculator India',
    description:
      'Work out PF and ESIC late payment interest and damages, and see which penalties can apply to your business. Free, no login.',
    url: 'https://compliancecheck.co.in/calculators/compliance-penalty-calculator',
    siteName: 'ComplianceCheck',
    locale: 'en_IN',
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'ComplianceCheck Penalty Exposure Calculator',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'PF, ESIC and Compliance Penalty Calculator India',
    description: 'Work out PF and ESIC late payment interest and damages, and see which penalties can apply to your business.',
    images: ['/og-image.png'],
  },
}

const webAppSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Compliance Penalty Calculator India',
  url: 'https://compliancecheck.co.in/calculators/compliance-penalty-calculator',
  description:
    'Free tool that works out PF and ESIC late payment interest and damages, and lists the penalties Indian law allows for a business by size and industry.',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Any',
  offers: {
    '@type': 'Offer',
    price: '0',
    priceCurrency: 'INR',
  },
  publisher: {
    '@type': 'Organization',
    name: 'ComplianceCheck',
    url: 'https://compliancecheck.co.in',
  },
}

export default function CompliancePenaltyCalculatorPage() {
  return (
    <>
      <JsonLd data={webAppSchema} />
      <JsonLd data={faqSchema(FAQ_ITEMS)} />
      <PenaltyCalculatorClient />
      <PenaltyRateSections />
      <div className="mx-auto max-w-3xl px-4 pb-12">
        <RelatedGuides
          slugs={PENALTY_CALCULATOR_RELATED_SLUGS}
          more={{ href: '/blog', label: 'Browse all compliance guides by topic' }}
        />
      </div>
    </>
  )
}

const sectionTitle = 'mt-10 mb-3 scroll-mt-24 text-2xl font-bold text-gray-900 dark:text-gray-100'
const para = 'leading-7 text-gray-700 dark:text-gray-300'
const cell = 'border border-neutral-200 px-3 py-2 dark:border-gray-700'
const head = `${cell} bg-neutral-100 font-semibold dark:bg-gray-800`
const link = 'font-medium text-primary underline underline-offset-2'
const official = { target: '_blank', rel: 'noopener noreferrer' }

/** Rs 1,00,000 for August 2026 wages (due 15 September 2026), paid 1 to 12 months late. */
const EXAMPLES = [
  { delay: '1 month', paidOn: '2026-10-15' },
  { delay: '3 months', paidOn: '2026-12-15' },
  { delay: '6 months', paidOn: '2027-03-15' },
  { delay: '12 months', paidOn: '2027-09-15' },
].map((e) => ({
  ...e,
  ...calculateLatePayment({ scheme: 'pf', amount: 100_000, wageMonth: '2026-08', paidOn: e.paidOn }),
}))

/**
 * Server-rendered sections so the PF / ESIC / FSSAI penalty queries each land
 * on a heading (with an anchor) that matches them. Rates and amounts come from
 * the calculator code so they never drift from it.
 */
function PenaltyRateSections() {
  const foodFine = PENALTY_RULES.find((r) => r.id === 'food_no_licence')?.maxFine ?? 0

  return (
    <div className="mx-auto max-w-3xl px-4">
      <section id="late-payment-calculator" className="scroll-mt-24">
        <h2 className={sectionTitle}>PF and ESIC late payment calculator</h2>
        <p className={para}>Enter what you paid late to see the interest and damages on top of it.</p>
        <LatePaymentCalculator />
      </section>

      <section id="pf-penalty-calculator">
        <h2 className={sectionTitle}>PF late payment: interest (7Q) and damages (14B)</h2>
        <p className={para}>
          PF is due by the 15th of the next month. If you pay later, you owe <strong>interest at{' '}
          {LATE_INTEREST_RATE * 100}% a year</strong> for each day of delay and <strong>damages</strong> that depend on how late you are:
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr><th className={head}>Delay</th><th className={head}>Damages (share of the amount due, for each month)</th></tr></thead>
            <tbody>
              <tr><td className={cell}>Less than 2 months</td><td className={cell}>0.25%</td></tr>
              <tr><td className={cell}>2 months to less than 4 months</td><td className={cell}>0.5%</td></tr>
              <tr><td className={cell}>4 months or more</td><td className={cell}>1%</td></tr>
            </tbody>
          </table>
        </div>
        <p className={`mt-3 ${para}`}>
          Damages can never be more than the amount due, and are charged only after a hearing. For example, on Rs 1,00,000 paid late:
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr><th className={head}>Paid late by</th><th className={head}>Interest</th><th className={head}>Damages</th></tr></thead>
            <tbody>
              {EXAMPLES.map((e) => (
                <tr key={e.delay}>
                  <td className={cell}>{e.delay}</td>
                  <td className={cell}>{formatPrice(e.interest)}</td>
                  <td className={cell}>{formatPrice(e.damages)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`mt-3 text-sm ${para}`}>
          Interest was Section 7Q and damages Section 14B of the EPF Act 1952. They are now in Sections 127 and 128 of the Code on
          Social Security 2020. Sources:{' '}
          <a href={INTEREST_NOTIFICATION} {...official} className={link}>interest notification S.O. 2698(E)</a> and{' '}
          <a href={EPF_SCHEME_2026} {...official} className={link}>EPF Scheme 2026, paragraph 23</a>. If you have a notice, read{' '}
          <Link href="/blog/surviving-an-epfo-7a-inquiry" className={link}>surviving an EPFO 7A inquiry</Link>.
        </p>
      </section>

      <section id="esic-penalty-calculator">
        <h2 className={sectionTitle}>ESIC late payment: interest and damages</h2>
        <p className={para}>
          ESI contributions are also due by the 15th of the next month. Late payment costs <strong>{LATE_INTEREST_RATE * 100}% a year</strong>{' '}
          in interest for each day of delay, plus damages of <strong>1% of the contribution for each month</strong> of delay, up to the
          contribution itself. ESIC must give you at least 15 days&apos; notice and a hearing before it charges damages.
        </p>
        <p className={`mt-3 text-sm ${para}`}>
          The 1% rate comes from the{' '}
          <a href={ESI_REGULATIONS_2026} {...official} className={link}>ESI (General) Regulations 2026, regulation 22</a>, dated 20
          November 2026. Contributions due before then used a scale of 5% to 25% a year, which the calculator above applies for
          older months.
        </p>
      </section>

      <section id="fssai-penalty-calculator">
        <h2 className={sectionTitle}>FSSAI penalties under the Food Safety and Standards Act</h2>
        <p className={para}>FSSAI penalties are fixed maximums per offence under the Food Safety and Standards Act, 2006:</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr><th className={head}>Offence</th><th className={head}>Section</th><th className={head}>Maximum penalty</th></tr></thead>
            <tbody>
              {[
                ['Operating without a licence', '63', `Up to Rs ${foodFine.toLocaleString('en-IN')}`],
                ['Sub-standard food', '51', 'Up to Rs 5,00,000'],
                ['Misbranded food', '52', 'Up to Rs 3,00,000'],
                ['Misleading advertisement', '53', 'Up to Rs 10,00,000'],
                ['Extraneous matter in food', '54', 'Up to Rs 1,00,000'],
                ["Not complying with the Food Safety Officer's directions", '55', 'Up to Rs 2,00,000'],
                ['Unhygienic or unsanitary processing', '56', 'Up to Rs 1,00,000'],
              ].map(([offence, section, max]) => (
                <tr key={offence}><td className={cell}>{offence}</td><td className={cell}>{section}</td><td className={cell}>{max}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`mt-3 text-sm ${para}`}>
          The licence penalty was Rs 5,00,000 and up to 6 months in jail until the{' '}
          <a href={JAN_VISHWAS_2023} {...official} className={link}>Jan Vishwas Act 2023</a> (Schedule, entry 35) changed it from{' '}
          <a href={JAN_VISHWAS_FOOD_START} {...official} className={link}>8 November 2023</a>. Unsafe food is punished
          separately, with jail in serious cases, under Section 59. See{' '}
          <Link href="/blog/fssai-penalties-improvement-notices-and-product-recalls" className="font-medium text-primary underline underline-offset-2">FSSAI penalties, improvement notices and recalls</Link>.
        </p>
      </section>

      {/* No postSlug: it would add ?src=blog, which sales reports drop as bot traffic. */}
      <AssessmentCTA assessment={ASSESSMENT_TYPES.STATUTORY_HEALTH} variant="end" />
    </div>
  )
}
