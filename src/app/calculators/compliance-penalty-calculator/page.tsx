import type { Metadata } from 'next'
import Link from 'next/link'
import { FAQ_ITEMS } from '@/lib/calculators/penalty-exposure/faq-content'
import { JsonLd } from '@/lib/seo/JsonLd'
import { faqSchema } from '@/lib/seo/schema'
import PenaltyCalculatorClient from './PenaltyCalculatorClient'
import { RelatedGuides } from '@/components/site/CalculatorGuide'
import { PENALTY_CALCULATOR_RELATED_SLUGS } from '@/lib/calculators/guide-content'
import { PENALTY_RULES } from '@/lib/calculators/penalty-exposure/rules'
import { AssessmentCTA } from '@/components/site/AssessmentCTA'
import { ASSESSMENT_TYPES } from '@/lib/constants/assessment-types'

export const metadata: Metadata = {
  title: 'Penalty Calculator India: PF 7Q/14B, ESIC, FSSAI, DPDP',
  description:
    'Free penalty calculator for Indian businesses: PF late payment interest and damages (7Q/14B), ESIC late payment, FSSAI, DPDP and Labour Codes. No login.',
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
    title: 'Free Compliance Penalty Calculator India 2026 — DPDP, Labour Codes, PF/ESI',
    description:
      'See your total statutory penalty exposure in 30 seconds. Covers DPDP Act, Labour Codes, EPF/ESI, POSH and more. Free, anonymous, no login.',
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
    title: 'Free Compliance Penalty Calculator India 2026',
    description: 'Calculate your statutory penalty exposure across DPDP, Labour Codes, EPF/ESI, POSH and more.',
    images: ['/og-image.png'],
  },
}

const webAppSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Indian Compliance Penalty Exposure Calculator',
  url: 'https://compliancecheck.co.in/calculators/compliance-penalty-calculator',
  description:
    'Free tool that estimates your business\'s financial exposure across Indian compliance laws including the DPDP Act 2023, Labour Codes 2025, EPF, ESI, POSH Act and more.',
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
const pct = (n: number) => `${Math.round(n * 1000) / 10}%`

/**
 * Server-rendered rate sections so the PF / ESIC / FSSAI penalty queries each
 * land on a heading (with an anchor) that matches them. EPF and ESI rates come
 * from PENALTY_RULES so they never drift from the calculator.
 */
function PenaltyRateSections() {
  const epf = PENALTY_RULES.find((r) => r.id === 'epf_late_payment')
  const esi = PENALTY_RULES.find((r) => r.id === 'esi_late_payment')
  const fssai = PENALTY_RULES.find((r) => r.id === 'fssai_no_license')
  const epfInterest = epf?.interestRate ?? 0.12
  const epfDamages = epf?.damagesRate ?? 0.01
  const esiInterest = esi?.interestRate ?? 0.12

  return (
    <div className="mx-auto max-w-3xl px-4">
      <nav aria-label="Penalty calculators by law" className="mt-10 flex flex-wrap gap-2 text-sm">
        {[
          ['#pf-penalty-calculator', 'PF / EPF late payment (7Q, 14B)'],
          ['#esic-penalty-calculator', 'ESIC late payment'],
          ['#fssai-penalty-calculator', 'FSSAI penalties'],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full border border-neutral-300 px-3 py-1 font-medium text-primary hover:border-primary dark:border-gray-700">
            {label}
          </a>
        ))}
      </nav>

      <section id="pf-penalty-calculator">
        <h2 className={sectionTitle}>PF late payment penalty calculator: interest (7Q) and damages (14B)</h2>
        <p className={para}>
          When EPF contributions are paid after the 15th of the following month, the employer owes two separate amounts on the
          arrears: <strong>interest under Section 7Q</strong> at {pct(epfInterest)} a year, and <strong>damages under Section 14B</strong>{' '}
          at {pct(epfDamages)} of the arrears for each month of delay ({pct(epfDamages * 12)} a year), capped at 100% of the arrears.
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr><th className={head}>Example: Rs 1,00,000 paid late by</th><th className={head}>Interest (7Q)</th><th className={head}>Damages (14B)</th></tr>
            </thead>
            <tbody>
              {[1, 3, 6, 12].map((months) => (
                <tr key={months}>
                  <td className={cell}>{months} month{months > 1 ? 's' : ''}</td>
                  <td className={cell}>Rs {Math.round(100000 * epfInterest * (months / 12)).toLocaleString('en-IN')}</td>
                  <td className={cell}>Rs {Math.round(100000 * Math.min(epfDamages * months, epf?.damagesCap ?? 1)).toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`mt-3 text-sm ${para}`}>
          Interest under 7Q cannot be waived; damages under 14B are levied after an EPFO hearing. See{' '}
          <Link href="/blog/surviving-an-epfo-7a-inquiry" className="font-medium text-primary underline underline-offset-2">surviving an EPFO 7A inquiry</Link>.
        </p>
      </section>

      <section id="esic-penalty-calculator">
        <h2 className={sectionTitle}>ESIC late payment penalty calculator</h2>
        <p className={para}>
          ESI contributions are also due by the 15th of the following month. Late payment attracts <strong>simple interest at{' '}
          {pct(esiInterest)} a year</strong> for every day of delay, plus <strong>damages</strong> that rise with the length of the delay:
        </p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr><th className={head}>Delay</th><th className={head}>Damages (a year, on the amount due)</th></tr></thead>
            <tbody>
              {[
                ['Under 2 months', '5%'],
                ['2 to 4 months', '10%'],
                ['4 to 6 months', '15%'],
                ['6 months or more', '25%'],
              ].map(([delay, rate]) => (
                <tr key={delay}><td className={cell}>{delay}</td><td className={cell}>{rate}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className={`mt-3 text-sm ${para}`}>
          Persistent non-payment can also be prosecuted under Section 85 of the ESI Act. More in{' '}
          <Link href="/blog/esic-inspections-damages-and-interest" className="font-medium text-primary underline underline-offset-2">ESIC inspections, damages and interest</Link>.
        </p>
      </section>

      <section id="fssai-penalty-calculator">
        <h2 className={sectionTitle}>FSSAI penalty calculator: penalties under the FSS Act</h2>
        <p className={para}>FSSAI penalties are fixed maximums per offence under the Food Safety and Standards Act, 2006:</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead><tr><th className={head}>Offence</th><th className={head}>Section</th><th className={head}>Maximum penalty</th></tr></thead>
            <tbody>
              {[
                ['Operating without a licence', '63', `Up to Rs ${(typeof fssai?.maxStatutory === 'number' ? fssai.maxStatutory : 500000).toLocaleString('en-IN')} and 6 months' imprisonment`],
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
          Unsafe food that causes harm is punished with imprisonment under Section 59. See{' '}
          <Link href="/blog/fssai-penalties-improvement-notices-and-product-recalls" className="font-medium text-primary underline underline-offset-2">FSSAI penalties, improvement notices and recalls</Link>.
        </p>
      </section>

      <AssessmentCTA assessment={ASSESSMENT_TYPES.STATUTORY_HEALTH} variant="end" postSlug="calculator-penalty" />
    </div>
  )
}
